'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { apiFetch, ApiClientError, API_BASE } from '@/lib/api';
import { AttendanceRecord, Employee, SalaryRecord } from '@/lib/types';
import { useAuth, getHomeRouteForRole } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { compressImage } from '@/lib/imageCompress';
import { STAFF_TEXT } from '@/lib/i18n';
import {
  Clock,
  CheckCircle2,
  LogIn,
  LogOut,
  ArrowRight,
  Camera,
  MapPin,
  RefreshCw,
  FileText,
  Download,
} from 'lucide-react';

interface MyAttendanceData {
  employee: Employee;
  shiftDate: string;
  todayRecord: AttendanceRecord | null;
  recent: AttendanceRecord[];
}

interface LocationPayload {
  lat: number | null;
  lng: number | null;
  label: string;
}

function resolveMediaUrl(url?: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const origin = API_BASE.replace(/\/api\/?$/, '');
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
}

async function reverseGeocodeCoords(lat: number, lng: number): Promise<string> {
  const coordsLabel = `${lat}, ${lng}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { signal: controller.signal, headers: { Accept: 'application/json' } }
    );
    clearTimeout(timer);
    if (!res.ok) return coordsLabel;
    const json = await res.json();
    const addr = json?.address || {};
    const parts = [
      addr.suburb || addr.neighbourhood || addr.road || addr.village || addr.town,
      addr.city || addr.state_district || addr.state,
    ].filter(Boolean);
    if (parts.length > 0) {
      return `${parts.slice(0, 2).join(', ')} (${coordsLabel})`;
    }
    if (typeof json?.display_name === 'string' && json.display_name.trim()) {
      const shortDisplay = json.display_name.split(',').slice(0, 3).join(',').trim();
      return `${shortDisplay} (${coordsLabel})`;
    }
    return coordsLabel;
  } catch {
    return coordsLabel;
  }
}

export function PunchWorkbench({ compact = false }: { compact?: boolean }) {
  const { user, lang, refreshMe } = useAuth();
  const { showToast } = useToast();
  const t = STAFF_TEXT[lang];

  const [data, setData] = useState<MyAttendanceData | null>(null);
  const [slips, setSlips] = useState<SalaryRecord[]>([]);
  const [now, setNow] = useState(() => new Date());
  const [submitting, setSubmitting] = useState(false);

  // Camera + Photo state
  const [cameraActive, setCameraActive] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Location state (captured automatically right after photo is clicked)
  const [locStatus, setLocStatus] = useState<'idle' | 'capturing' | 'ready' | 'error'>('idle');
  const [location, setLocation] = useState<LocationPayload>({
    lat: null,
    lng: null,
    label: '',
  });

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const attRes = await apiFetch<MyAttendanceData>('/attendance/my');
      setData(attRes);
      const punched = Boolean(
        attRes.todayRecord &&
        (attRes.todayRecord.punchInAt ||
          ['on_time', 'late'].includes(attRes.todayRecord.status))
      );
      if (punched) {
        const slipRes = await apiFetch<SalaryRecord[]>('/salaries/my').catch(
          () => [] as SalaryRecord[]
        );
        setSlips(slipRes);
      } else {
        setSlips([]);
      }
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    loadStatus();
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearInterval(timer);
      stopCamera();
    };
  }, [loadStatus, stopCamera]);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => { });
    }
  }, [cameraActive]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  const captureLocation = useCallback((): Promise<LocationPayload> => {
    setLocStatus('capturing');
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        const fallback = { lat: null, lng: null, label: 'GPS unsupported on device' };
        setLocation(fallback);
        setLocStatus('error');
        return resolve(fallback);
      }
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          const label = await reverseGeocodeCoords(lat, lng);
          const payload = {
            lat,
            lng,
            label,
          };
          setLocation(payload);
          setLocStatus('ready');
          resolve(payload);
        },
        () => {
          const fallback = { lat: null, lng: null, label: 'Location permission denied' };
          setLocation(fallback);
          setLocStatus('error');
          resolve(fallback);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    });
  }, []);

  const startLiveCamera = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      showToast({
        type: 'error',
        title: 'Live camera unavailable',
        description: 'Open on HTTPS or localhost and allow camera permission to take a live selfie.',
      });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      showToast({
        type: 'error',
        title: 'Camera permission required',
        description: 'Please allow camera access in your browser settings to capture your selfie.',
      });
    }
  };

  const applyCapturedFile = async (rawFile: File) => {
    try {
      const compressed = await compressImage(rawFile, 960, 0.78);
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
      setPhotoFile(compressed);
      setPhotoPreviewUrl(URL.createObjectURL(compressed));
      stopCamera();
      // Step 2: automatically capture GPS location right after photo click
      await captureLocation();
    } catch {
      showToast({ type: 'error', title: 'Could not process photo' });
    }
  };

  const captureFromVideo = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `selfie_${Date.now()}.jpg`, { type: 'image/jpeg' });
        void applyCapturedFile(file);
      },
      'image/jpeg',
      0.85
    );
  };

  const handlePunchIn = async () => {
    if (!photoFile) {
      showToast({ type: 'error', title: t.photoRequiredHint });
      return;
    }
    setSubmitting(true);
    try {
      let loc = location;
      if (locStatus === 'idle') {
        loc = await captureLocation();
      }
      const formData = new FormData();
      formData.append('photo', photoFile);
      formData.append('location', JSON.stringify(loc));

      await apiFetch('/attendance/punch-in', {
        method: 'POST',
        body: formData,
      });

      showToast({
        type: 'success',
        title: t.punchIn,
        description: new Date().toLocaleTimeString('en-IN'),
      });
      setPhotoFile(null);
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
      setPhotoPreviewUrl('');
      setLocStatus('idle');
      await Promise.all([loadStatus(), refreshMe()]);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Punch in failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePunchOut = async () => {
    if (!photoFile) {
      showToast({ type: 'error', title: 'Take your live selfie first to enable Punch Out.' });
      return;
    }
    setSubmitting(true);
    try {
      let loc = location;
      if (locStatus === 'idle') {
        loc = await captureLocation();
      }
      const formData = new FormData();
      formData.append('photo', photoFile);
      formData.append('location', JSON.stringify(loc));

      await apiFetch('/attendance/punch-out', {
        method: 'POST',
        body: formData,
      });
      showToast({
        type: 'success',
        title: t.punchOut,
        description: new Date().toLocaleTimeString('en-IN'),
      });
      setPhotoFile(null);
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
      setPhotoPreviewUrl('');
      setLocStatus('idle');
      await loadStatus();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Punch out failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const todayRec = data?.todayRecord;
  const hasPunchedIn = Boolean(
    todayRec && (todayRec.punchInAt || ['on_time', 'late'].includes(todayRec.status))
  );
  const hasPunchedOut = Boolean(todayRec?.punchOutAt);

  const renderSelfieAndLocation = (heading: string) => (
    <>
      <div className="rounded-xl border border-borderWarm bg-canvas/60 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink">
            {heading}
          </span>
          {photoFile && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> Ready
            </span>
          )}
        </div>

        {cameraActive && (
          <div className="space-y-2.5">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full max-h-64 rounded-lg bg-black object-cover scale-x-[-1]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={captureFromVideo}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg bg-navy text-sm font-semibold text-white hover:bg-navy-hover"
              >
                <Camera className="h-4 w-4" />
                Click Selfie
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="min-h-[48px] rounded-lg border border-borderWarm bg-surface px-4 text-xs font-medium text-inkMuted"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {photoPreviewUrl && !cameraActive && (
          <div className="flex items-center gap-3">
            <img
              src={photoPreviewUrl}
              alt="Selfie preview"
              className="h-20 w-20 rounded-lg border border-borderWarm object-cover shrink-0"
            />
            <div className="flex-1 space-y-1.5">
              <p className="text-xs font-medium text-ink">Live selfie captured</p>
              <button
                type="button"
                onClick={() => {
                  setPhotoFile(null);
                  setPhotoPreviewUrl('');
                  setLocStatus('idle');
                  void startLiveCamera();
                }}
                className="inline-flex items-center gap-1 rounded-md border border-borderWarm bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-mutedSurface"
              >
                <RefreshCw className="h-3 w-3" />
                {t.retakePhoto}
              </button>
            </div>
          </div>
        )}

        {!cameraActive && !photoPreviewUrl && (
          <button
            type="button"
            onClick={startLiveCamera}
            className="flex w-full min-h-[50px] items-center justify-center gap-2 rounded-lg bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-hover transition"
          >
            <Camera className="h-4 w-4" />
            <span>{t.captureCamera}</span>
          </button>
        )}
      </div>

      <div className="rounded-xl border border-borderWarm bg-canvas/60 p-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <MapPin
            className={`h-4 w-4 shrink-0 ${
              locStatus === 'ready'
                ? 'text-emerald-700'
                : locStatus === 'error'
                ? 'text-amber-700'
                : 'text-inkMuted'
            }`}
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink">
              {locStatus === 'capturing'
                ? t.capturingLocation
                : locStatus === 'ready'
                ? t.locationCaptured
                : locStatus === 'error'
                ? t.locationFailed
                : 'Step 2: GPS location auto-captures after selfie'}
            </p>
            {location.label && locStatus !== 'idle' && (
              <p className="text-[11px] text-inkMuted truncate tabular-nums">
                {location.label}
              </p>
            )}
          </div>
        </div>
        {photoFile && (
          <button
            type="button"
            onClick={() => void captureLocation()}
            className="shrink-0 rounded-md border border-borderWarm bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-mutedSurface"
          >
            {t.retryLocation}
          </button>
        )}
      </div>
    </>
  );

  return (
    <div className={compact ? 'space-y-4' : 'grid grid-cols-1 lg:grid-cols-3 gap-6'}>
      {/* Left / Main: Live Clock + Photo & Location Punch Card */}
      <div className={compact ? 'space-y-4' : 'lg:col-span-2 space-y-5'}>
        <div className="rounded-xl border border-borderWarm bg-surface p-5 sm:p-6 text-center shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wider text-inkMuted">
            {now.toLocaleDateString('en-IN', {
              weekday: 'long',
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </p>
          <p className="mt-1 text-4xl font-bold text-navy tabular-nums">
            {now.toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </p>

          {data?.employee?.shiftId && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-mutedSurface px-3 py-1.5 text-xs font-medium text-ink">
              <Clock className="h-3.5 w-3.5 text-navy" />
              <span>
                {t.assignedShift}: {data.employee.shiftId.name} (
                {data.employee.shiftId.startTime}–{data.employee.shiftId.endTime})
              </span>
            </div>
          )}

          <div className="mt-5 text-left">
            {!hasPunchedIn && todayRec?.status !== 'on_leave' ? (
              <div className="space-y-4">
                {renderSelfieAndLocation(t.takeSelfie)}

                {/* Step 3: Punch In */}
                <button
                  type="button"
                  onClick={handlePunchIn}
                  disabled={!photoFile || locStatus === 'capturing' || submitting}
                  className="flex w-full min-h-[54px] items-center justify-center gap-2 rounded-lg bg-brass text-base font-semibold text-white hover:bg-brass-light active:scale-[0.99] transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <LogIn className="h-5 w-5" />
                  <span>{submitting ? '...' : t.punchIn}</span>
                </button>
                {!photoFile && (
                  <p className="text-center text-xs text-inkMuted">
                    {t.photoRequiredHint}
                  </p>
                )}
              </div>
            ) : todayRec?.status === 'on_leave' ? (
              <div className="rounded-lg bg-blue-50 px-4 py-4 text-center text-sm font-semibold text-blue-800">
                On Approved Leave Today
              </div>
            ) : !hasPunchedOut ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                  {todayRec?.punchInPhotoUrl && (
                    <img
                      src={resolveMediaUrl(todayRec.punchInPhotoUrl)}
                      alt="Punch in selfie"
                      className="h-14 w-14 rounded-lg object-cover border border-emerald-300 shrink-0"
                    />
                  )}
                  <div className="text-left min-w-0 flex-1">
                    <p className="font-semibold">
                      {t.punchedInAt}{' '}
                      {todayRec?.punchInAt
                        ? new Date(todayRec.punchInAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                        : ''}
                      {' · '}
                      {todayRec?.status === 'late' ? t.late : t.onTime}
                    </p>
                    {todayRec?.punchInLocation?.label && (
                      <p className="mt-0.5 text-[11px] text-emerald-800 truncate">
                        In Location: {todayRec.punchInLocation.label}
                      </p>
                    )}
                  </div>
                </div>
                {user && user.role !== 'kitchen' && (
                  <Link
                    href={getHomeRouteForRole(user.role, true)}
                    className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-lg bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-hover transition"
                  >
                    <span>
                      {user.role === 'housekeeping'
                        ? 'Open My Cleaning Tasks'
                        : 'Open Dashboard & Operations'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}

                {renderSelfieAndLocation('Punch-Out Selfie (Camera Only)')}

                <button
                  type="button"
                  onClick={handlePunchOut}
                  disabled={!photoFile || locStatus === 'capturing' || submitting}
                  className="flex w-full min-h-[54px] items-center justify-center gap-2 rounded-lg bg-red-700 text-base font-semibold text-white hover:bg-red-800 active:scale-[0.99] transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <LogOut className="h-5 w-5" />
                  <span>{submitting ? '...' : t.punchOut}</span>
                </button>
                {!photoFile && (
                  <p className="text-center text-xs text-inkMuted">
                    Take your live camera selfie first to enable Punch Out.
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-4 text-emerald-900">
                <CheckCircle2 className="h-6 w-6 text-emerald-700" />
                <p className="text-sm font-semibold">{t.shiftCompleted}</p>
                <p className="text-xs tabular-nums">
                  In:{' '}
                  {todayRec?.punchInAt
                    ? new Date(todayRec.punchInAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                    : ''}{' '}
                  · Out:{' '}
                  {todayRec?.punchOutAt
                    ? new Date(todayRec.punchOutAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                    : ''}{' '}
                  ({((todayRec?.workingMinutes || 0) / 60).toFixed(1)}h)
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Recent Attendance History */}
        <div className="rounded-xl border border-borderWarm bg-surface shadow-card">
          <div className="border-b border-borderWarm px-4 py-3">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-inkMuted">
              {t.recentAttendance}
            </h2>
          </div>
          <div className="divide-y divide-borderWarm">
            {(data?.recent || []).length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-inkMuted">
                No attendance records yet.
              </p>
            ) : (
              data?.recent.map((r) => (
                <div
                  key={r._id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {r.punchInPhotoUrl && (
                      <img
                        src={resolveMediaUrl(r.punchInPhotoUrl)}
                        alt={r.date}
                        className="h-9 w-9 rounded-md object-cover border border-borderWarm shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-ink tabular-nums">{r.date}</p>
                      <p className="text-inkMuted tabular-nums flex items-center gap-1">
                        <span>
                          {r.punchInAt
                            ? new Date(r.punchInAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                            : '—'}
                        </span>
                        <ArrowRight className="h-3 w-3 shrink-0" />
                        <span>
                          {r.punchOutAt
                            ? new Date(r.punchOutAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                            : '—'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded px-2 py-1 text-[11px] font-semibold uppercase shrink-0 ${r.status === 'on_time'
                      ? 'bg-emerald-50 text-emerald-800'
                      : r.status === 'late'
                        ? 'bg-amber-50 text-amber-800'
                        : r.status === 'on_leave'
                          ? 'bg-blue-50 text-blue-800'
                          : 'bg-red-50 text-red-800'
                      }`}
                  >
                    {r.status.replace('_', ' ')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Right / Bottom: My Salary Slips */}
      <div className="rounded-xl border border-borderWarm bg-surface shadow-card h-fit">
        <div className="flex items-center justify-between border-b border-borderWarm px-4 py-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-navy" />
            <h2 className="text-xs font-semibold uppercase tracking-wide text-inkMuted">
              {t.mySalarySlips}
            </h2>
          </div>
          {data?.employee && (
            <span className="text-xs font-semibold text-navy tabular-nums">
              ₹{data.employee.dailyRate.toLocaleString('en-IN')}/day
            </span>
          )}
        </div>
        <div className="divide-y divide-borderWarm">
          {slips.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-inkMuted">
              Salary slips appear once attendance is recorded.
            </p>
          ) : (
            slips.map((s) => (
              <div key={s._id} className="px-4 py-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-ink tabular-nums">
                      {s.month}
                    </p>
                    <p className="text-[11px] text-inkMuted tabular-nums">
                      {s.presentDays}d present · OT {s.overtimeHours}h
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-navy tabular-nums">
                      ₹{s.netSalary.toLocaleString('en-IN')}
                    </p>
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${s.status === 'finalized'
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-amber-50 text-amber-800'
                        }`}
                    >
                      {s.status}
                    </span>
                  </div>
                </div>
                <a
                  href={`${API_BASE}/salaries/${s._id}/slip`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-borderWarm bg-canvas py-1.5 text-xs font-semibold text-navy hover:bg-mutedSurface"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Slip (PDF)
                </a>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
