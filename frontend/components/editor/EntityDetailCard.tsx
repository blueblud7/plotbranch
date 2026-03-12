'use client';

import { useEffect, useRef } from 'react';
import { EntityItem } from './EntityHighlightExtension';

interface EntityDetailCardProps {
  entity: EntityItem;
  position: { x: number; y: number };
  onClose: () => void;
}

function CharacterCard({ data, name }: { data: Record<string, any>; name: string }) {
  const profile = data.profile_json || data;
  const role = profile.role || data.role || '';
  const race = profile.race || profile.species || '';
  const personality: string[] = profile.personality_traits || profile.traits || [];
  const speech = profile.speech_style || profile.speaking_style || '';
  const appearance = profile.appearance || profile.physical_description || '';
  const imageUrl = profile.image_url || null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {imageUrl ? (
          <img src={imageUrl} alt={name} className="w-8 h-8 rounded-lg object-cover flex-shrink-0" />
        ) : (
          <span className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900 flex items-center justify-center text-sm font-bold text-amber-600 dark:text-amber-400 flex-shrink-0">
            {name[0]}
          </span>
        )}
        <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm truncate">{name}</h3>
        <span className="ml-auto text-xs px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300 flex-shrink-0">
          캐릭터
        </span>
      </div>
      {(role || race) && (
        <p className="text-xs text-gray-600 dark:text-gray-400">
          {[role, race].filter(Boolean).join(' · ')}
        </p>
      )}
      {personality.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {personality.slice(0, 3).map((trait, i) => (
            <span
              key={i}
              className="text-xs px-1.5 py-0.5 rounded-full bg-orange-100 dark:bg-orange-900 text-orange-700 dark:text-orange-300"
            >
              {trait}
            </span>
          ))}
        </div>
      )}
      {speech && (
        <p className="text-xs text-gray-500 dark:text-gray-400 italic truncate">
          말투: {speech}
        </p>
      )}
      {appearance && (
        <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
          {appearance}
        </p>
      )}
    </div>
  );
}

function LocationCard({ data, name }: { data: Record<string, any>; name: string }) {
  const category = data.category || '';
  const ruleText: string = data.rule_text || '';
  const preview = ruleText.slice(0, 150);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-teal-400 flex-shrink-0" />
        <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm truncate">{name}</h3>
        {category && (
          <span className="ml-auto text-xs px-1.5 py-0.5 rounded bg-teal-100 dark:bg-teal-900 text-teal-700 dark:text-teal-300 flex-shrink-0">
            {category}
          </span>
        )}
      </div>
      {preview && (
        <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-4">
          {preview}{ruleText.length > 150 ? '…' : ''}
        </p>
      )}
    </div>
  );
}

export default function EntityDetailCard({ entity, position, onClose }: EntityDetailCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [onClose]);

  // Adjust position to stay within viewport
  const cardWidth = 280;
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800;
  const cardMaxHeight = 320;

  let x = position.x;
  let y = position.y;

  if (x + cardWidth > viewportWidth - 8) {
    x = viewportWidth - cardWidth - 8;
  }
  if (x < 8) x = 8;
  if (y + cardMaxHeight > viewportHeight - 8) {
    y = position.y - cardMaxHeight - 24;
  }

  return (
    <div
      ref={cardRef}
      className="fixed z-[200] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-xl shadow-xl p-3 overflow-y-auto"
      style={{
        left: x,
        top: y,
        width: cardWidth,
        maxHeight: cardMaxHeight,
      }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {entity.type === 'character' ? (
        <CharacterCard data={entity.data} name={entity.name} />
      ) : (
        <LocationCard data={entity.data} name={entity.name} />
      )}
    </div>
  );
}
