import React from 'react';
import { format } from 'date-fns';

export default function RoomStatusIndicator({ bookings }) {
  const now = new Date();
  const todayStr = format(now, 'yyyy-MM-dd');
  const currentTime = format(now, 'HH:mm');

  const currentBooking = bookings.find(b =>
    b.date === todayStr &&
    (b.status === 'agendado' || b.status === 'em_andamento') &&
    b.start_time <= currentTime &&
    b.end_time > currentTime
  );

  const nextBooking = bookings
    .filter(b =>
      b.date === todayStr &&
      (b.status === 'agendado' || b.status === 'em_andamento') &&
      b.start_time > currentTime
    )
    .sort((a, b) => a.start_time.localeCompare(b.start_time))[0];

  if (currentBooking) {
    return (
      <div className="flex items-center gap-2 bg-yellow-500/20 border border-yellow-300/30 rounded-full px-4 py-2">
        <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 animate-pulse" />
        <span className="text-sm font-medium text-white">
          Em Andamento · até {currentBooking.end_time}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 bg-green-500/20 border border-green-300/30 rounded-full px-4 py-2">
      <span className="w-2.5 h-2.5 rounded-full bg-green-400 animate-pulse" />
      <span className="text-sm font-medium text-white">
        {nextBooking ? `Disponível · próx. ${nextBooking.start_time}` : 'Sala Disponível'}
      </span>
    </div>
  );
}