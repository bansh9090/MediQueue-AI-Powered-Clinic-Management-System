import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Clock, Check, AlertCircle, Calendar } from 'lucide-react';

const SlotPicker = ({ doctor, onBookingSuccess, onClose }) => {
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return d.toISOString().split('T')[0];
  });
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const toast = useToast();

  // Generate 7 upcoming date options
  const dateOptions = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const dateStr = d.toISOString().split('T')[0];
    const dayLabel = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' });
    const formatted = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return { dateStr, dayLabel, formatted };
  });

  const fetchSlots = async (date) => {
    try {
      setLoading(true);
      setSelectedSlot(null);
      const res = await api.get(`/slots/${doctor._id}?date=${date}`);
      setSlots(res.data.data || []);
    } catch (err) {
      toast.error('Failed to load slots for selected date.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (doctor?._id && selectedDate) {
      fetchSlots(selectedDate);
    }
  }, [doctor, selectedDate]);

  const handleBook = async () => {
    if (!selectedSlot) {
      toast.warning('Please select an available time slot.');
      return;
    }

    try {
      setBookingLoading(true);
      const res = await api.post('/appointments', {
        slotId: selectedSlot._id,
        reason: reason.trim() || 'General Consultation',
      });

      toast.success('Appointment successfully scheduled!');
      if (onBookingSuccess) onBookingSuccess(res.data.data);
      if (onClose) onClose();
    } catch (err) {
      if (err.response?.status === 409) {
        toast.error('⚠️ Slot conflict: This time slot was just booked by another patient! Refreshing slots...');
        fetchSlots(selectedDate);
      } else {
        toast.error(err.response?.data?.message || 'Failed to book appointment.');
      }
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Doctor Summary */}
      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex items-center justify-between">
        <div>
          <h4 className="font-bold text-slate-800 text-base">{doctor.userId?.name}</h4>
          <p className="text-xs text-blue-600 font-semibold">{doctor.specialization} • {doctor.roomNumber}</p>
        </div>
        <div className="text-right">
          <span className="text-xs text-slate-500 font-medium">Slot Duration</span>
          <p className="text-sm font-bold text-slate-700">{doctor.consultationDuration || 30} mins</p>
        </div>
      </div>

      {/* Date Tabs */}
      <div>
        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
          Select Appointment Date
        </label>
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
          {dateOptions.map((opt) => {
            const isSelected = selectedDate === opt.dateStr;
            return (
              <button
                key={opt.dateStr}
                onClick={() => setSelectedDate(opt.dateStr)}
                className={`shrink-0 flex flex-col items-center justify-center w-24 py-2.5 px-2 rounded-xl border text-xs transition ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-500/20 font-bold'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                }`}
              >
                <span className="text-[11px] uppercase tracking-wider opacity-90">{opt.dayLabel}</span>
                <span className="text-sm font-bold mt-0.5">{opt.formatted}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Slots Grid */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
            Available Time Slots ({slots.filter((s) => s.status === 'available').length} Open)
          </label>
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Available
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" /> Booked
            </span>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-400 text-sm">Loading available slots...</div>
        ) : slots.length === 0 ? (
          <div className="py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 p-6">
            <Calendar className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-600">No slots configured for this date.</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-56 overflow-y-auto p-1">
            {slots.map((slot) => {
              const isAvailable = slot.status === 'available';
              const isSelected = selectedSlot?._id === slot._id;

              return (
                <button
                  key={slot._id}
                  disabled={!isAvailable}
                  onClick={() => setSelectedSlot(slot)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-500/30'
                      : isAvailable
                      ? 'bg-emerald-50/70 text-emerald-800 border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300'
                      : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed line-through'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  <span>{slot.startTime}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 ml-0.5" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Reason for Visit */}
      <div>
        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
          Reason for Consultation / Symptoms
        </label>
        <textarea
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Mild chest discomfort, routine checkup, or prescription renewal..."
          className="w-full text-xs sm:text-sm p-3 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
        />
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 transition"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!selectedSlot || bookingLoading}
          onClick={handleBook}
          className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {bookingLoading ? 'Securing Slot...' : 'Confirm Appointment'}
        </button>
      </div>
    </div>
  );
};

export default SlotPicker;
