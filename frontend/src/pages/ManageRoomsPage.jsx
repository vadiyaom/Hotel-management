import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Edit3,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import roomsApi from '../api/roomsApi.js';
import { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfirmModal from '../components/ConfirmModal.jsx';
import { formatINR } from '../utils/pricing.js';
import { DEFAULT_ROOM_PLACEHOLDER, getImageUrl } from '../utils/media.js';

const ROOM_STATUSES = ['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE'];
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const EMPTY_FORM = {
  room_number: '',
  room_type_id: '',
  floor: '1',
  price_per_night: '4500',
  status: 'AVAILABLE',
  image_url: '',
  notes: '',
};

function validatePhotoFile(file) {
  if (!file) return 'No file selected.';
  if (!ALLOWED_MIME.includes(file.type)) {
    return 'Only JPEG, PNG, and WebP images are allowed.';
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return 'Image exceeds the 5 MB size limit.';
  }
  return null;
}

function PhotoPickerSection({
  tab,
  onTabChange,
  previewUrl,
  selectedFile,
  onFileSelected,
  imageUrlInput,
  onImageUrlChange,
  uploadProgress,
  uploading,
  hasCustomPhoto,
  onDeleteCustomPhoto,
  deletingPhoto,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) onFileSelected(file);
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          Room Photo
        </span>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => onTabChange('upload')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold transition ${
              tab === 'upload'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UploadCloud className="h-3.5 w-3.5" />
            Upload Image
          </button>
          <button
            type="button"
            onClick={() => onTabChange('url')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold transition ${
              tab === 'url'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            Image URL
          </button>
        </div>
      </div>

      {/* Live Preview */}
      <div className="flex items-center gap-3">
        <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-200">
          <img
            src={previewUrl || DEFAULT_ROOM_PLACEHOLDER}
            alt="Room preview"
            onError={(e) => {
              e.currentTarget.src = DEFAULT_ROOM_PLACEHOLDER;
            }}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="min-w-0 flex-1 text-xs text-slate-600">
          {selectedFile ? (
            <p className="truncate font-semibold text-indigo-700">
              Selected: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(0)} KB)
            </p>
          ) : hasCustomPhoto ? (
            <p className="font-semibold text-emerald-700">Custom room photo active</p>
          ) : (
            <p className="text-slate-500">Using room type default cover photo</p>
          )}
          {hasCustomPhoto && onDeleteCustomPhoto ? (
            <button
              type="button"
              disabled={deletingPhoto || uploading}
              onClick={onDeleteCustomPhoto}
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 disabled:opacity-50"
            >
              {deletingPhoto ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Trash2 className="h-3 w-3" />
              )}
              Delete Custom Photo
            </button>
          ) : null}
        </div>
      </div>

      {tab === 'upload' ? (
        <div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${
              dragging
                ? 'border-indigo-500 bg-indigo-50'
                : 'border-slate-300 bg-white hover:border-indigo-400 hover:bg-indigo-50/40'
            }`}
          >
            <ImagePlus className="mx-auto h-6 w-6 text-indigo-500" />
            <p className="mt-1.5 text-xs font-semibold text-slate-700">
              Drag & drop an image here, or <span className="text-indigo-600">browse files</span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">JPEG, PNG, or WebP · Max 5 MB</p>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFileSelected(file);
                e.target.value = '';
              }}
              className="hidden"
            />
          </div>

          {uploading ? (
            <div className="mt-2 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-indigo-700">
                <span className="inline-flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Uploading photo...
                </span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-indigo-100">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all"
                  style={{ width: `${Math.max(10, uploadProgress)}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div>
          <label className="label-text">Direct Image URL</label>
          <input
            type="url"
            value={imageUrlInput}
            onChange={(e) => onImageUrlChange(e.target.value)}
            placeholder="https://images.unsplash.com/photo-..."
            className="input-field bg-white py-2"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Leave blank to fall back to the room category&apos;s cover photo.
          </p>
        </div>
      )}
    </div>
  );
}

export default function ManageRoomsPage() {
  const { isAdmin } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Add / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [photoTab, setPhotoTab] = useState('upload');
  const [selectedFile, setSelectedFile] = useState(null);
  const [localPreview, setLocalPreview] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deletingPhoto, setDeletingPhoto] = useState(false);

  // Quick "Change Photo" modal state
  const [quickPhotoRoom, setQuickPhotoRoom] = useState(null);
  const [quickTab, setQuickTab] = useState('upload');
  const [quickFile, setQuickFile] = useState(null);
  const [quickPreview, setQuickPreview] = useState('');
  const [quickUrl, setQuickUrl] = useState('');
  const [quickProgress, setQuickProgress] = useState(0);
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickDeleting, setQuickDeleting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const revokeUrl = (url) => {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  };

  useEffect(() => {
    return () => {
      revokeUrl(localPreview);
      revokeUrl(quickPreview);
    };
  }, [localPreview, quickPreview]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [roomsRes, typesRes] = await Promise.all([
        roomsApi.getRooms(),
        roomsApi.getRoomTypes(),
      ]);
      setRooms(Array.isArray(roomsRes) ? roomsRes : roomsRes?.items || []);
      setRoomTypes(Array.isArray(typesRes) ? typesRes : typesRes?.items || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load rooms inventory.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetModalPhotoState = () => {
    revokeUrl(localPreview);
    setSelectedFile(null);
    setLocalPreview('');
    setUploadProgress(0);
    setUploadingPhoto(false);
    setPhotoTab('upload');
  };

  const openCreate = () => {
    resetModalPhotoState();
    setEditingRoom(null);
    setForm({
      ...EMPTY_FORM,
      room_type_id: roomTypes[0]?.id ? String(roomTypes[0].id) : '',
    });
    setModalOpen(true);
  };

  const openEdit = (room) => {
    resetModalPhotoState();
    setEditingRoom(room);
    setForm({
      room_number: String(room.room_number || ''),
      room_type_id: String(room.room_type_id || room.room_type?.id || ''),
      floor: String(room.floor ?? 1),
      price_per_night: String(room.price_per_night ?? room.room_type?.base_price_per_night ?? 0),
      status: String(room.status || 'AVAILABLE').toUpperCase(),
      image_url: room.custom_image_url || '',
      notes: room.notes || '',
    });
    setModalOpen(true);
  };

  const handleSelectModalFile = (file) => {
    const err = validatePhotoFile(file);
    if (err) {
      toast.error(err);
      return;
    }
    revokeUrl(localPreview);
    setSelectedFile(file);
    setLocalPreview(URL.createObjectURL(file));
  };

  const handleDeleteEditPhoto = async () => {
    if (!editingRoom) return;
    setDeletingPhoto(true);
    try {
      const updated = await roomsApi.deleteRoomPhoto(editingRoom.id);
      setEditingRoom(updated);
      setForm((p) => ({ ...p, image_url: '' }));
      resetModalPhotoState();
      toast.success('Custom room photo removed. Reverted to room type cover.');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete room photo.'));
    } finally {
      setDeletingPhoto(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      room_number: form.room_number.trim(),
      room_type_id: Number(form.room_type_id),
      floor: Number(form.floor),
      price_per_night: Number(form.price_per_night),
      status: form.status,
      notes: form.notes.trim() || undefined,
    };

    if (photoTab === 'url') {
      payload.image_url = form.image_url.trim();
    }

    setSaving(true);
    try {
      let savedRoom;
      if (editingRoom) {
        savedRoom = await roomsApi.updateRoom(editingRoom.id, payload);
      } else {
        savedRoom = await roomsApi.createRoom(payload);
      }

      if (photoTab === 'upload' && selectedFile && savedRoom?.id) {
        setUploadingPhoto(true);
        await roomsApi.uploadRoomPhoto(savedRoom.id, selectedFile, setUploadProgress);
      }

      toast.success(
        editingRoom
          ? `Room ${payload.room_number} updated!`
          : `Room ${payload.room_number} added!`,
      );
      resetModalPhotoState();
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save room.'));
    } finally {
      setUploadingPhoto(false);
      setSaving(false);
    }
  };

  const openQuickPhotoModal = (room) => {
    revokeUrl(quickPreview);
    setQuickPhotoRoom(room);
    setQuickFile(null);
    setQuickPreview('');
    setQuickUrl(room.custom_image_url || '');
    setQuickProgress(0);
    setQuickTab('upload');
  };

  const closeQuickPhotoModal = () => {
    revokeUrl(quickPreview);
    setQuickPhotoRoom(null);
    setQuickFile(null);
    setQuickPreview('');
    setQuickProgress(0);
  };

  const handleSelectQuickFile = (file) => {
    const err = validatePhotoFile(file);
    if (err) {
      toast.error(err);
      return;
    }
    revokeUrl(quickPreview);
    setQuickFile(file);
    setQuickPreview(URL.createObjectURL(file));
  };

  const handleSaveQuickPhoto = async (e) => {
    e.preventDefault();
    if (!quickPhotoRoom) return;

    setQuickSaving(true);
    try {
      if (quickTab === 'upload') {
        if (!quickFile) {
          toast.error('Choose an image file to upload.');
          return;
        }
        await roomsApi.uploadRoomPhoto(quickPhotoRoom.id, quickFile, setQuickProgress);
        toast.success(`Updated photo for Room ${quickPhotoRoom.room_number}!`);
      } else {
        await roomsApi.updateRoom(quickPhotoRoom.id, { image_url: quickUrl.trim() });
        toast.success(`Updated photo URL for Room ${quickPhotoRoom.room_number}!`);
      }
      closeQuickPhotoModal();
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update room photo.'));
    } finally {
      setQuickSaving(false);
    }
  };

  const handleDeleteQuickPhoto = async () => {
    if (!quickPhotoRoom) return;
    setQuickDeleting(true);
    try {
      await roomsApi.deleteRoomPhoto(quickPhotoRoom.id);
      toast.success(`Removed custom photo for Room ${quickPhotoRoom.room_number}.`);
      closeQuickPhotoModal();
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete room photo.'));
    } finally {
      setQuickDeleting(false);
    }
  };

  const handleQuickStatus = async (room, nextStatus) => {
    try {
      await roomsApi.updateRoomStatus(room.id, nextStatus);
      toast.success(`Room ${room.room_number} marked ${nextStatus}.`);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update room status.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await roomsApi.deleteRoom(deleteTarget.id);
      toast.success(`Room ${deleteTarget.room_number} removed.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete room.'));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = rooms.filter((r) => {
    const matchStatus = !statusFilter || String(r.status || '').toUpperCase() === statusFilter;
    const hay = `${r.room_number || ''} ${r.room_type?.name || ''} ${r.room_type_name || ''}`.toLowerCase();
    return matchStatus && (!search.trim() || hay.includes(search.trim().toLowerCase()));
  });

  const modalPreviewUrl =
    photoTab === 'upload' && localPreview
      ? localPreview
      : photoTab === 'url' && form.image_url.trim()
        ? getImageUrl(form.image_url.trim())
        : editingRoom
          ? getImageUrl(editingRoom.image_url)
          : getImageUrl(
              roomTypes.find((rt) => String(rt.id) === String(form.room_type_id))?.image_url,
            );

  const quickPreviewUrl =
    quickTab === 'upload' && quickPreview
      ? quickPreview
      : quickTab === 'url' && quickUrl.trim()
        ? getImageUrl(quickUrl.trim())
        : getImageUrl(quickPhotoRoom?.image_url);

  const columns = [
    {
      label: 'Photo',
      render: (r) => (
        <div className="relative h-12 w-16 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
          <img
            src={getImageUrl(r.image_url)}
            alt={`Room ${r.room_number}`}
            onError={(e) => {
              e.currentTarget.src = DEFAULT_ROOM_PLACEHOLDER;
            }}
            className="h-full w-full object-cover"
          />
          {r.has_custom_photo ? (
            <span className="absolute bottom-0.5 right-0.5 rounded bg-indigo-600/90 px-1 text-[9px] font-bold text-white">
              Custom
            </span>
          ) : null}
        </div>
      ),
    },
    {
      label: 'Room',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">Room {r.room_number}</p>
          <p className="text-xs text-slate-500">Floor {r.floor ?? 1}</p>
        </div>
      ),
    },
    {
      label: 'Category',
      render: (r) => r.room_type?.name || r.room_type_name || 'Standard',
    },
    {
      label: 'Rate / Night',
      render: (r) => (
        <span className="font-semibold text-slate-900">
          {formatINR(r.price_per_night ?? r.room_type?.base_price_per_night ?? 0)}
        </span>
      ),
    },
    {
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      label: 'Quick Status Toggle',
      render: (r) => (
        <select
          value={String(r.status || 'AVAILABLE').toUpperCase()}
          onChange={(e) => handleQuickStatus(r, e.target.value)}
          className="input-field w-40 py-1.5 text-xs"
        >
          {ROOM_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      ),
    },
    {
      label: 'Actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (r) =>
        isAdmin ? (
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => openQuickPhotoModal(r)}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              title="Change Photo"
            >
              <Camera className="h-3.5 w-3.5" />
              Photo
            </button>
            <button
              type="button"
              onClick={() => openEdit(r)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              title="Edit room"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(r)}
              className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
              title="Delete room"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Status only</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Manage Rooms</h2>
          <p className="text-sm text-slate-500">
            Upload room photos, paste external image links, edit pricing, and toggle status.
          </p>
        </div>
        {isAdmin ? (
          <button type="button" onClick={openCreate} className="btn-primary py-2">
            <Plus className="h-4 w-4" />
            Add Room
          </button>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search room number or type..."
        filterValue={statusFilter}
        onFilterChange={setStatusFilter}
        filterLabel="All Room Statuses"
        filterOptions={ROOM_STATUSES.map((s) => ({ value: s, label: s }))}
        emptyTitle="No rooms found"
      />

      {/* Add / Edit Room Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingRoom ? `Edit Room ${editingRoom.room_number}` : 'Add New Room'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  resetModalPhotoState();
                  setModalOpen(false);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Room Number *</label>
                  <input
                    type="text"
                    value={form.room_number}
                    onChange={(e) => setForm((p) => ({ ...p, room_number: e.target.value }))}
                    placeholder="301"
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label className="label-text">Floor *</label>
                  <input
                    type="number"
                    min="0"
                    value={form.floor}
                    onChange={(e) => setForm((p) => ({ ...p, floor: e.target.value }))}
                    className="input-field"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label-text">Room Type *</label>
                <select
                  value={form.room_type_id}
                  onChange={(e) => setForm((p) => ({ ...p, room_type_id: e.target.value }))}
                  className="input-field"
                  required
                >
                  <option value="">Select type...</option>
                  {roomTypes.map((rt) => (
                    <option key={rt.id} value={rt.id}>
                      {rt.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Price / Night (₹) *</label>
                  <input
                    type="number"
                    min="500"
                    step="50"
                    value={form.price_per_night}
                    onChange={(e) => setForm((p) => ({ ...p, price_per_night: e.target.value }))}
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label className="label-text">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    className="input-field"
                  >
                    {ROOM_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <PhotoPickerSection
                tab={photoTab}
                onTabChange={setPhotoTab}
                previewUrl={modalPreviewUrl}
                selectedFile={selectedFile}
                onFileSelected={handleSelectModalFile}
                imageUrlInput={form.image_url}
                onImageUrlChange={(val) => setForm((p) => ({ ...p, image_url: val }))}
                uploadProgress={uploadProgress}
                uploading={uploadingPhoto}
                hasCustomPhoto={Boolean(editingRoom?.has_custom_photo)}
                onDeleteCustomPhoto={editingRoom ? handleDeleteEditPhoto : null}
                deletingPhoto={deletingPhoto}
              />

              <div>
                <label className="label-text">Internal Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Corner view, king bed, newly renovated..."
                  className="input-field"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    resetModalPhotoState();
                    setModalOpen(false);
                  }}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving || uploadingPhoto} className="btn-primary">
                  {saving || uploadingPhoto ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {editingRoom ? 'Save Changes' : 'Add Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Quick Change Photo Modal */}
      {quickPhotoRoom ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Change Photo · Room {quickPhotoRoom.room_number}
                </h3>
                <p className="text-xs text-slate-500">
                  {quickPhotoRoom.room_type?.name || quickPhotoRoom.room_type_name}
                </p>
              </div>
              <button
                type="button"
                onClick={closeQuickPhotoModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveQuickPhoto} className="mt-5 space-y-4">
              <PhotoPickerSection
                tab={quickTab}
                onTabChange={setQuickTab}
                previewUrl={quickPreviewUrl}
                selectedFile={quickFile}
                onFileSelected={handleSelectQuickFile}
                imageUrlInput={quickUrl}
                onImageUrlChange={setQuickUrl}
                uploadProgress={quickProgress}
                uploading={quickSaving && quickTab === 'upload'}
                hasCustomPhoto={Boolean(quickPhotoRoom.has_custom_photo)}
                onDeleteCustomPhoto={handleDeleteQuickPhoto}
                deletingPhoto={quickDeleting}
              />

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={closeQuickPhotoModal}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={quickSaving} className="btn-primary">
                  {quickSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {quickTab === 'upload' ? 'Upload & Save' : 'Save Photo URL'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Room"
        message={`Remove Room ${deleteTarget?.room_number} from inventory? This cannot be undone.`}
        confirmText="Delete Room"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
