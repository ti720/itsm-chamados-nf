import React from 'react';

export default function AudioPlayer({ url }) {
  return (
    <div className="mt-2 flex items-center gap-2 bg-black/5 rounded-lg p-2 max-w-[260px]">
      <span className="text-base">🎙️</span>
      <audio src={url} controls className="w-full h-8" preload="metadata" />
    </div>
  );
}

export function isAudioUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return /\.(mp3|wav|webm|ogg|m4a|mp4|mpeg|oga|opus)$/i.test(url);
}