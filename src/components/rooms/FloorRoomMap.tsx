'use client';

import React from 'react';
import { Room, RoomStatus } from '@/lib/types';
import { RoomStatusBadge } from '@/components/ui/RoomStatusBadge';
import {
  LogIn,
  LogOut,
  History,
  Camera,
  UserCheck,
  Sparkles,
  Wrench,
  CheckCircle2,
  Edit2,
  Receipt,
  PlusCircle,
} from 'lucide-react';

const LEFT_BORDER_STATUS: Record<RoomStatus, string> = {
  available: 'border-l-[#32A77F]',
  occupied: 'border-l-[#D94B68]',
  cleaning: 'border-l-[#E8A23A]',
  ready: 'border-l-[#6285D6]',
  out_of_order: 'border-l-[#94A3B8]',
};

export function FloorRoomMap({
  rooms,
  canOperateStays,
  canReviewPhotos,
  onCheckIn,
  onCheckOut,
  onOpenFolio,
  onOpenHistory,
  onOpenReview,
  onEdit,
}: {
  rooms: Room[];
  canOperateStays: boolean;
  canReviewPhotos: boolean;
  onCheckIn?: (room: Room) => void;
  onCheckOut?: (room: Room) => void;
  onOpenFolio?: (room: Room) => void;
  onOpenHistory: (room: Room) => void;
  onOpenReview?: (room: Room) => void;
  onEdit?: (room: Room) => void;
}) {
  const floors = Array.from(new Set(rooms.map((r) => r.floor))).sort(
    (a, b) => a - b
  );

  return (
    <div className="space-y-6 animate-floor-fade">
      {floors.map((floor) => {
        const floorRooms = rooms.filter((r) => r.floor === floor);
        const availCount = floorRooms.filter((r) => r.status === 'available').length;
        const occCount = floorRooms.filter((r) => r.status === 'occupied').length;
        const cleanCount = floorRooms.filter((r) => r.status === 'cleaning').length;
        const readyCount = floorRooms.filter((r) => r.status === 'ready').length;

        return (
          <section
            key={floor}
            className="rounded-[14px] border border-[var(--pms-border)] bg-[var(--pms-card)] shadow-[0_3px_12px_rgba(15,23,42,0.04)] overflow-hidden transition-colors duration-200"
          >
            {/* Floor Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pms-border)] bg-[var(--pms-card)] px-5 py-3.5">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--pms-navy)] px-3 py-1 text-xs font-semibold tracking-wide text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--pms-gold)]" />
                  Floor {floor}
                </span>
                <span className="text-[13px] font-medium text-[var(--pms-text-muted)] tabular-nums">
                  {floorRooms.length} Rooms
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[13px] font-medium tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[var(--st-avail-text)]">
                  <span className="h-2 w-2 rounded-full bg-[#32A77F]" />
                  {availCount} available
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--st-occ-text)]">
                  <span className="h-2 w-2 rounded-full bg-[#D94B68]" />
                  {occCount} occupied
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--st-clean-text)]">
                  <span className="h-2 w-2 rounded-full bg-[#E8A23A]" />
                  {cleanCount} cleaning
                </span>
                {readyCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-[var(--st-ready-text)]">
                    <span className="h-2 w-2 rounded-full bg-[#6285D6]" />
                    {readyCount} ready
                  </span>
                )}
              </div>
            </div>

            {/* Responsive Room Grid: 4 cols desktop, 2 cols tablet, 1 col mobile */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 bg-[var(--pms-card-subtle)] p-4 sm:p-5">
              {floorRooms.map((room, idx) => (
                <article
                  key={room._id}
                  style={{ animationDelay: `${Math.min(idx, 11) * 28}ms` }}
                  className={`animate-room-in flex flex-col justify-between rounded-[14px] border border-[var(--pms-border)] border-l-4 ${
                    LEFT_BORDER_STATUS[room.status]
                  } bg-[var(--pms-card)] p-[18px] sm:p-5 shadow-[0_3px_12px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_10px_24px_rgba(15,23,42,0.12)]`}
                >
                  <div>
                    {/* Top Row: Room # + Type + Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-heading text-[21px] font-bold leading-tight text-[var(--pms-text)] tabular-nums">
                          {room.roomNumber}
                        </h4>
                        <p className="mt-0.5 text-[13px] font-medium text-[var(--pms-text-muted)]">
                          {room.type}
                        </p>
                      </div>
                      <RoomStatusBadge status={room.status} size="xs" />
                    </div>

                    {/* Nightly Rate + Manager Edit Button */}
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <p className="text-[16px] font-semibold text-[var(--pms-text)] tabular-nums">
                        ₹{room.ratePerNight.toLocaleString('en-IN')}
                        <span className="ml-1 text-[12.5px] font-normal text-[var(--pms-text-muted)]">
                          / night
                        </span>
                      </p>
                      {onEdit && (
                        <button
                          type="button"
                          onClick={() => onEdit(room)}
                          title="Edit room / maintenance status"
                          aria-label={`Edit room ${room.roomNumber}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--pms-border)] bg-[var(--pms-card)] text-[var(--pms-text-muted)] transition-colors duration-200 hover:bg-[var(--pms-btn-gray)] hover:text-[var(--pms-text)] focus:outline-none focus:ring-2 focus:ring-[var(--pms-navy)]/20"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Dynamic Context Area */}
                    {room.status === 'available' && (
                      <div className="mt-3 flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--st-avail-text)]">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>Inspected & ready for guest</span>
                      </div>
                    )}

                    {room.status === 'occupied' && room.currentStayId && (() => {
                      const billing = room.currentStayId.billing;
                      const balanceDue = billing?.balanceDue ?? 0;
                      const paidAmount = billing?.paidAmount ?? 0;
                      const extrasTotal = billing?.additionalChargesTotal ?? 0;
                      return (
                        <div className="mt-3 rounded-[10px] border border-[var(--st-occ-border)] bg-[var(--st-occ-bg)] px-3 py-2.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <UserCheck className="h-3.5 w-3.5 shrink-0 text-[var(--st-occ-text)]" />
                              <p className="truncate text-[13px] font-semibold text-[var(--pms-text)]">
                                {room.currentStayId.guestName}
                              </p>
                            </div>
                            {billing && (
                              <span
                                className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                                  balanceDue > 0
                                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                    : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                }`}
                              >
                                {balanceDue > 0
                                  ? `Due ₹${balanceDue.toLocaleString('en-IN')}`
                                  : 'Paid'}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 pl-5 text-[12px] text-[var(--pms-text-muted)] tabular-nums">
                            Out:{' '}
                            <span className="font-medium text-[var(--st-occ-text)]">
                              {new Date(
                                room.currentStayId.expectedCheckOutAt
                              ).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </p>
                          <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--st-occ-border)]/70 pt-2 text-[11.5px]">
                            <span className="text-[var(--pms-text-muted)] tabular-nums truncate">
                              Paid ₹{paidAmount.toLocaleString('en-IN')}
                              {extrasTotal > 0 ? ` · +₹${extrasTotal.toLocaleString('en-IN')} ext` : ''}
                            </span>
                            {onOpenFolio && (
                              <button
                                type="button"
                                onClick={() => onOpenFolio(room)}
                                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 text-[11.5px] font-semibold text-[var(--pms-navy)] border border-[var(--pms-border)] shadow-xs transition-colors hover:bg-[var(--pms-navy)] hover:text-white"
                              >
                                {canOperateStays ? (
                                  <>
                                    <PlusCircle className="h-3 w-3" />
                                    <span>Extras / Pay</span>
                                  </>
                                ) : (
                                  <>
                                    <Receipt className="h-3 w-3" />
                                    <span>Folio</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {room.status === 'cleaning' && (
                      <div className="mt-3 rounded-[10px] border border-[var(--st-clean-border)] bg-[var(--st-clean-bg)] px-3 py-2 text-[12.5px] font-medium text-[var(--st-clean-text)]">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {room.currentTaskId?.acceptedBy
                              ? `Assigned: ${room.currentTaskId.acceptedBy.name}`
                              : 'Awaiting housekeeper'}
                          </span>
                        </div>
                      </div>
                    )}

                    {room.status === 'ready' && (
                      <div className="mt-3 rounded-[10px] border border-[var(--st-ready-border)] bg-[var(--st-ready-bg)] px-3 py-2 text-[12.5px] font-medium text-[var(--st-ready-text)]">
                        5 photos awaiting Manager review
                      </div>
                    )}

                    {room.status === 'out_of_order' && (
                      <div className="mt-3 rounded-[10px] border border-[var(--st-ooo-border)] bg-[var(--st-ooo-bg)] px-3 py-2 text-[12.5px] text-[var(--st-ooo-text)]">
                        <div className="flex items-center gap-1.5">
                          <Wrench className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {room.notes || 'Under maintenance'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Actions — Single-line guaranteed */}
                  <div className="mt-4 flex items-center gap-2 border-t border-[var(--pms-border)] pt-3.5">
                    {canOperateStays && room.status === 'available' && onCheckIn && (
                      <button
                        type="button"
                        onClick={() => onCheckIn(room)}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--pms-navy)] px-3 text-[13px] font-semibold text-white transition-colors duration-200 hover:bg-[var(--pms-navy-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--pms-navy)]/30"
                      >
                        <LogIn className="h-3.5 w-3.5 shrink-0" />
                        <span>Check In</span>
                      </button>
                    )}

                    {canOperateStays && room.status === 'occupied' && onCheckOut && (
                      <button
                        type="button"
                        onClick={() => onCheckOut(room)}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--st-occ-border)] bg-[var(--st-occ-bg)] px-3 text-[13px] font-semibold text-[var(--st-occ-text)] transition-colors duration-200 hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[#D94B68]/25"
                      >
                        <LogOut className="h-3.5 w-3.5 shrink-0" />
                        <span>Check Out</span>
                      </button>
                    )}

                    {canReviewPhotos && room.status === 'ready' && onOpenReview && (
                      <button
                        type="button"
                        onClick={() => onOpenReview(room)}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--pms-navy)] px-3 text-[13px] font-semibold text-white transition-colors duration-200 hover:bg-[var(--pms-navy-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--pms-navy)]/30"
                      >
                        <Camera className="h-3.5 w-3.5 shrink-0 text-[var(--pms-gold)]" />
                        <span>Review</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenHistory(room)}
                      title="Room & photo history"
                      className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--pms-btn-gray)] px-3 text-[13px] font-medium text-[var(--pms-btn-gray-text)] transition-colors duration-200 hover:bg-[var(--pms-btn-gray-hover)] hover:text-[var(--pms-text)] focus:outline-none focus:ring-2 focus:ring-slate-400/30"
                    >
                      <History className="h-3.5 w-3.5 shrink-0" />
                      <span>History</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
