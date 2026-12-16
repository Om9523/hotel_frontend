'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { Room, RoomStatus, HousekeepingTask } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { FloorRoomMap } from '@/components/rooms/FloorRoomMap';
import { CheckInModal, RoomHistoryModal, RoomFolioModal, CheckOutModal } from '@/components/rooms/RoomModals';
import { PhotoReviewModal } from '@/components/housekeeping/PhotoReviewModal';
import { RoomStatusBadge } from '@/components/ui/RoomStatusBadge';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton, EmptyState } from '@/components/ui/Feedback';
import { Plus, Search, LayoutGrid, List, Edit2 } from 'lucide-react';

export default function RoomsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'map' | 'table'>('map');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [floorFilter, setFloorFilter] = useState<string>('');

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [formState, setFormState] = useState({
    roomNumber: '',
    floor: 1,
    type: 'Deluxe' as Room['type'],
    ratePerNight: 3200,
    status: 'available' as RoomStatus,
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const [checkInRoom, setCheckInRoom] = useState<Room | null>(null);
  const [checkOutRoom, setCheckOutRoom] = useState<Room | null>(null);
  const [folioRoom, setFolioRoom] = useState<Room | null>(null);
  const [historyRoom, setHistoryRoom] = useState<Room | null>(null);
  const [reviewTask, setReviewTask] = useState<HousekeepingTask | null>(null);

  const isManager = user?.role === 'manager';
  const canOperateStays = user?.role === 'reception' || isManager;

  const loadRooms = useCallback(async () => {
    try {
      const data = await apiFetch<Room[]>('/rooms');
      setRooms(data);
    } catch {
      showToast({ type: 'error', title: 'Failed to load rooms' });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const openCreateModal = () => {
    setEditingRoom(null);
    setFormState({
      roomNumber: '',
      floor: 1,
      type: 'Deluxe',
      ratePerNight: 3200,
      status: 'available',
      notes: '',
    });
    setRoomModalOpen(true);
  };

  const openEditModal = (r: Room) => {
    setEditingRoom(r);
    setFormState({
      roomNumber: r.roomNumber,
      floor: r.floor,
      type: r.type,
      ratePerNight: r.ratePerNight,
      status: r.status,
      notes: r.notes || '',
    });
    setRoomModalOpen(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingRoom) {
        await apiFetch(`/rooms/${editingRoom._id}`, {
          method: 'PATCH',
          body: JSON.stringify(formState),
        });
        showToast({ type: 'success', title: `Room ${formState.roomNumber} updated` });
      } else {
        await apiFetch('/rooms', {
          method: 'POST',
          body: JSON.stringify({
            roomNumber: formState.roomNumber,
            floor: formState.floor,
            type: formState.type,
            ratePerNight: formState.ratePerNight,
            status: formState.status === 'out_of_order' ? 'out_of_order' : 'available',
            notes: formState.notes,
          }),
        });
        showToast({ type: 'success', title: `Room ${formState.roomNumber} created` });
      }
      setRoomModalOpen(false);
      loadRooms();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredRooms = rooms.filter((r) => {
    if (statusFilter && r.status !== statusFilter) return false;
    if (floorFilter && String(r.floor) !== floorFilter) return false;
    if (
      search &&
      !r.roomNumber.toLowerCase().includes(search.toLowerCase()) &&
      !(r.currentStayId?.guestName || '')
        .toLowerCase()
        .includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const floors = Array.from(new Set(rooms.map((r) => r.floor))).sort((a, b) => a - b);

  return (
    <div className="space-y-5 bg-[var(--pms-bg)] -m-4 sm:-m-6 p-4 sm:p-6 min-h-[calc(100vh-4rem)] transition-colors duration-200">
      {/* Page Subheader + Floor Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="mt-0.5 text-[13px] text-[var(--pms-text-muted)]">
          Live inventory, guest check-in/out, and housekeeping readiness across hotel
        </p>


        {/* Floor Switcher Pills */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)] p-1 shadow-[0_2px_8px_rgba(15,23,42,0.03)]">
          <button
            type="button"
            onClick={() => setFloorFilter('')}
            className={`h-8 rounded-lg px-3 text-[13px] font-semibold transition-all duration-200 ${floorFilter === ''
              ? 'bg-[var(--pms-navy)] text-white shadow-sm'
              : 'text-[var(--pms-text-muted)] hover:bg-[var(--pms-bg)] hover:text-[var(--pms-text)]'
              }`}
          >
            All Floors
          </button>
          {floors.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFloorFilter(String(f))}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition-all duration-200 ${floorFilter === String(f)
                ? 'bg-[var(--pms-navy)] text-white shadow-sm'
                : 'text-[var(--pms-text-muted)] hover:bg-[var(--pms-bg)] hover:text-[var(--pms-text)]'
                }`}
            >
              {floorFilter === String(f) && (
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--pms-gold)]" />
              )}
              Floor {f}
            </button>
          ))}
        </div>
      </div>

      {/* Filter & View Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--pms-border)] bg-[var(--pms-card)] p-3.5 shadow-[0_3px_12px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--pms-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search room or guest..."
              className="h-9 w-56 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] pl-9 pr-3 text-[13px] text-[var(--pms-text)] placeholder:text-[var(--pms-text-muted)] focus:border-[var(--pms-navy)] focus:outline-none focus:ring-2 focus:ring-[var(--pms-navy)]/15"
            />
          </div>

          <select
            value={floorFilter}
            onChange={(e) => setFloorFilter(e.target.value)}
            aria-label="Filter by floor"
            className="h-9 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-[13px] font-medium text-[var(--pms-text)] focus:border-[var(--pms-navy)] focus:outline-none"
          >
            <option value="">All Floors</option>
            {floors.map((f) => (
              <option key={f} value={String(f)}>
                Floor {f}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="h-9 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-[13px] font-medium text-[var(--pms-text)] focus:border-[var(--pms-navy)] focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="available">Available</option>
            <option value="occupied">Occupied</option>
            <option value="cleaning">Cleaning</option>
            <option value="ready">Ready</option>
            <option value="out_of_order">Out of order</option>
          </select>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex rounded-lg border border-[var(--pms-border)] bg-[var(--pms-bg)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold transition-all duration-200 ${viewMode === 'map'
                ? 'bg-[var(--pms-card)] text-[var(--pms-text)] shadow-sm'
                : 'text-[var(--pms-text-muted)] hover:text-[var(--pms-text)]'
                }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Floor Map
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold transition-all duration-200 ${viewMode === 'table'
                ? 'bg-[var(--pms-card)] text-[var(--pms-text)] shadow-sm'
                : 'text-[var(--pms-text-muted)] hover:text-[var(--pms-text)]'
                }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
          </div>

          {isManager && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--pms-navy)] px-4 text-[13px] font-semibold text-white transition-colors duration-200 hover:bg-[var(--pms-navy-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--pms-navy)]/30"
            >
              <Plus className="h-4 w-4 text-[var(--pms-gold)]" />
              Add Room
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="rounded-[14px] border border-[var(--pms-border)] bg-[var(--pms-card]">
          <TableSkeleton rows={6} />
        </div>
      ) : filteredRooms.length === 0 ? (
        <EmptyState title="No rooms match your filter" />
      ) : viewMode === 'map' ? (
        <FloorRoomMap
          key={floorFilter || 'all'}
          rooms={filteredRooms}
          canOperateStays={canOperateStays}
          canReviewPhotos={isManager || user?.role === 'super_admin'}
          onCheckIn={setCheckInRoom}
          onCheckOut={setCheckOutRoom}
          onOpenFolio={setFolioRoom}
          onOpenHistory={setHistoryRoom}
          onEdit={isManager ? openEditModal : undefined}
          onOpenReview={(room) => {
            if (room.currentTaskId?._id) {
              apiFetch<HousekeepingTask>(
                `/housekeeping/${room.currentTaskId._id}`
              ).then(setReviewTask);
            }
          }}
        />
      ) : (
        <div className="animate-floor-fade overflow-x-auto rounded-[14px] border border-[var(--pms-border)] bg-[var(--pms-card)] shadow-[0_3px_12px_rgba(15,23,42,0.04)]">
          <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-[var(--pms-border)] bg-[var(--pms-card-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--pms-text-muted)]">
              <tr>
                <th className="px-5 py-3.5">Room</th>
                <th className="px-5 py-3.5">Floor</th>
                <th className="px-5 py-3.5">Type</th>
                <th className="px-5 py-3.5">Rate / Night</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Current Guest / Task</th>
                <th className="px-5 py-3.5">Billing / Dues</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pms-border)]">
              {filteredRooms.map((r) => (
                <tr key={r._id} className="transition-colors hover:bg-[var(--pms-card-subtle)]">
                  <td className="px-5 py-3 font-heading text-[15px] font-bold text-[var(--pms-text)] tabular-nums">
                    {r.roomNumber}
                  </td>
                  <td className="px-5 py-3 text-[var(--pms-text-muted)] tabular-nums">
                    Floor {r.floor}
                  </td>
                  <td className="px-5 py-3 font-medium text-[var(--pms-text)]">{r.type}</td>
                  <td className="px-5 py-3 font-semibold text-[var(--pms-text)] tabular-nums">
                    ₹{r.ratePerNight.toLocaleString('en-IN')}
                  </td>
                  <td className="px-5 py-3">
                    <RoomStatusBadge status={r.status} size="xs" />
                  </td>
                  <td className="px-5 py-3 text-[13px] text-[var(--pms-text-muted)]">
                    {r.currentStayId ? r.currentStayId.guestName : r.notes || '—'}
                  </td>
                  <td className="px-5 py-3 text-[12.5px] tabular-nums">
                    {r.currentStayId?.billing ? (
                      <div className="flex flex-col">
                        <span className="text-[var(--pms-text-muted)]">
                          Paid ₹{r.currentStayId.billing.paidAmount.toLocaleString('en-IN')}
                          {r.currentStayId.billing.additionalChargesTotal > 0
                            ? ` (+₹${r.currentStayId.billing.additionalChargesTotal.toLocaleString('en-IN')} ext)`
                            : ''}
                        </span>
                        <span
                          className={`font-semibold ${
                            r.currentStayId.billing.balanceDue > 0
                              ? 'text-rose-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {r.currentStayId.billing.balanceDue > 0
                            ? `Due ₹${r.currentStayId.billing.balanceDue.toLocaleString('en-IN')}`
                            : 'Paid in full'}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[var(--pms-text-muted)]">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right space-x-2 whitespace-nowrap">
                    {r.currentStayId && (
                      <button
                        type="button"
                        onClick={() => setFolioRoom(r)}
                        className="inline-flex h-8 items-center rounded-lg bg-[var(--pms-navy)] px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--pms-navy-hover)]"
                      >
                        {canOperateStays ? 'Extras / Pay' : 'Folio'}
                      </button>
                    )}
                    {canOperateStays && r.status === 'occupied' && (
                      <button
                        type="button"
                        onClick={() => setCheckOutRoom(r)}
                        className="inline-flex h-8 items-center rounded-lg border border-[var(--st-occ-border)] bg-[var(--st-occ-bg)] px-3 text-xs font-semibold text-[var(--st-occ-text)] transition-colors hover:opacity-90"
                      >
                        Check Out
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setHistoryRoom(r)}
                      className="inline-flex h-8 items-center rounded-lg bg-[var(--pms-btn-gray)] px-3 text-xs font-medium text-[var(--pms-btn-gray-text)] transition-colors hover:bg-[var(--pms-btn-gray-hover)] hover:text-[var(--pms-text)]"
                    >
                      History
                    </button>
                    {isManager && (
                      <button
                        type="button"
                        onClick={() => openEditModal(r)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-xs font-semibold text-[var(--pms-text)] transition-colors hover:bg-[var(--pms-card-subtle)]"
                      >
                        <Edit2 className="h-4 w-4" />
                        Edit
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Room Modals */}
      <CheckInModal
        room={checkInRoom}
        onClose={() => setCheckInRoom(null)}
        onSuccess={loadRooms}
      />
      <RoomFolioModal
        room={folioRoom}
        canOperateStays={canOperateStays}
        onClose={() => setFolioRoom(null)}
        onUpdated={loadRooms}
      />
      <CheckOutModal
        room={checkOutRoom}
        onClose={() => setCheckOutRoom(null)}
        onCheckedOut={loadRooms}
      />
      <RoomHistoryModal
        room={historyRoom}
        onClose={() => setHistoryRoom(null)}
      />
      <PhotoReviewModal
        task={reviewTask}
        readOnly={!isManager}
        onClose={() => setReviewTask(null)}
        onReviewed={loadRooms}
      />

      {/* Room Edit Modal */}
      <Modal
        open={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title={editingRoom ? `Edit Room ${editingRoom.roomNumber}` : 'Add Room'}
        maxWidth="max-w-3xl"
      >
        <div className="p-6">
          <h2 className="mb-4 text-xl font-semibold">
            {editingRoom ? 'Edit Room' : 'Add Room'}
          </h2>

          <form onSubmit={handleSaveRoom} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-[var(--pms-text)]">
                  Room Number
                </label>
                <input
                  type="text"
                  value={formState.roomNumber}
                  onChange={(e) => setFormState({ ...formState, roomNumber: e.target.value })}
                  required
                  className="h-10 w-full rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-sm text-[var(--pms-text)] placeholder:text-[var(--pms-text-muted)] focus:border-[var(--pms-navy)] focus:outline-none focus:ring-2 focus:ring-[var(--pms-navy)]/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-[var(--pms-text)]">
                  Floor
                </label>
                <input
                  type="number"
                  value={formState.floor}
                  onChange={(e) => setFormState({ ...formState, floor: Number(e.target.value) })}
                  min={1}
                  required
                  className="h-10 w-full rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-sm text-[var(--pms-text)] placeholder:text-[var(--pms-text-muted)] focus:border-[var(--pms-navy)] focus:outline-none focus:ring-2 focus:ring-[var(--pms-navy)]/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-[var(--pms-text)]">
                  Room Type
                </label>
                <select
                  value={formState.type}
                  onChange={(e) => setFormState({ ...formState, type: e.target.value as Room['type'] })}
                  required
                  className="h-10 w-full rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-sm text-[var(--pms-text)] focus:border-[var(--pms-navy)] focus:outline-none"
                >
                  <option value="Deluxe">Deluxe</option>
                  <option value="Suite">Suite</option>
                  <option value="Standard">Standard</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-[var(--pms-text)]">
                  Rate per Night
                </label>
                <input
                  type="number"
                  value={formState.ratePerNight}
                  onChange={(e) => setFormState({ ...formState, ratePerNight: Number(e.target.value) })}
                  min={0}
                  required
                  className="h-10 w-full rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-sm text-[var(--pms-text)] placeholder:text-[var(--pms-text-muted)] focus:border-[var(--pms-navy)] focus:outline-none focus:ring-2 focus:ring-[var(--pms-navy)]/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-[var(--pms-text)]">
                  Status
                </label>
                <select
                  value={formState.status}
                  onChange={(e) => setFormState({ ...formState, status: e.target.value as RoomStatus })}
                  required
                  className="h-10 w-full rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-sm text-[var(--pms-text)] focus:border-[var(--pms-navy)] focus:outline-none"
                >
                  <option value="available">Available</option>
                  <option value="occupied">Occupied</option>
                  <option value="cleaning">Cleaning</option>
                  <option value="ready">Ready</option>
                  <option value="out_of_order">Out of order</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-[var(--pms-text)]">
                Notes
              </label>
              <textarea
                value={formState.notes}
                onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                rows={3}
                className="w-full rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 py-2 text-sm text-[var(--pms-text)] placeholder:text-[var(--pms-text-muted)] focus:border-[var(--pms-navy)] focus:outline-none focus:ring-2 focus:ring-[var(--pms-navy)]/15"
              />
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRoomModalOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-4 text-sm font-semibold text-[var(--pms-text)] transition-colors hover:bg-[var(--pms-card-subtle)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[var(--pms-navy)] px-4 text-sm font-semibold text-white transition-colors duration-200 hover:bg-[var(--pms-navy-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--pms-navy)]/30"
              >
                {saving ? 'Saving...' : editingRoom ? 'Update Room' : 'Create Room'}
              </button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
