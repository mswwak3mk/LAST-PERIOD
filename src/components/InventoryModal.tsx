import React, { useState } from 'react';
import { Lock, MapPin, X } from 'lucide-react';
import { DOCUMENTS, RECORDINGS, SIDE_QUESTS, ZONES } from '../game/content';
import { getFloorFromY, getZoneAt } from '../game/rules';
import { FloorLevel, Language, PlayerProgress } from '../game/types';

export type InventoryTab = 'items' | 'docs' | 'tapes' | 'quests' | 'map';

interface InventoryModalProps {
  lang: Language;
  progress: PlayerProgress;
  initialTab?: InventoryTab;
  selectedDocId?: string | null;
  selectedRecId?: string | null;
  onUseBattery: () => void;
  onPlayRecording: (recId: string) => void;
  onClose: () => void;
}

const FLOOR_LABELS: Record<FloorLevel, { ar: string; en: string; code: string }> = {
  2: { ar: 'السطح', en: 'Rooftop', code: 'RF' },
  1: { ar: 'الدور الثاني', en: '2nd Floor', code: '2F' },
  0: { ar: 'الأرضي والساحة', en: 'Ground & Yard', code: '1F' },
  [-1]: { ar: 'القبو والأسرار', en: 'Basement', code: 'B1' },
};

export const InventoryModal: React.FC<InventoryModalProps> = ({
  lang,
  progress,
  initialTab = 'items',
  selectedDocId,
  selectedRecId,
  onUseBattery,
  onPlayRecording,
  onClose,
}) => {
  const [tab, setTab] = useState<InventoryTab>(initialTab);
  const [activeDoc, setActiveDoc] = useState<string | null>(selectedDocId ?? null);
  const [activeRec, setActiveRec] = useState<string | null>(selectedRecId ?? null);
  const playerFloor = getFloorFromY(progress.position.y);
  const [mapFloor, setMapFloor] = useState<FloorLevel>(playerFloor);
  const isAr = lang === 'ar';

  const docEntry = DOCUMENTS.find((d) => d.id === activeDoc);
  const recEntry = RECORDINGS.find((r) => r.id === activeRec);
  const currentZone = getZoneAt(progress.position);

  const isZoneLocked = (zoneId: string) => {
    if (zoneId === 'principal_office') return !progress.unlockedDoors.includes('door_principal');
    if (zoneId === 'room_12') return !progress.room12Unlocked && !progress.unlockedDoors.includes('door_room_12');
    if (zoneId === 'unmapped_room') return !progress.secretRoomUnlocked && !progress.unlockedDoors.includes('door_unmapped_room');
    return false;
  };

  const floorZones = ZONES.filter(
    (z) => z.floor === mapFloor && z.category !== 'outdoor' || (mapFloor === 2 && z.id === 'rooftop'),
  );
  // Put large backdrop zones first so smaller rooms draw cleanly on top
  const orderedZones = [...floorZones].sort((a, b) => {
    const areaA = (a.maxX - a.minX) * (a.maxZ - a.minZ);
    const areaB = (b.maxX - b.minX) * (b.maxZ - b.minZ);
    return areaB - areaA;
  });

  const playerYawDeg = (-progress.yaw * 180) / Math.PI;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(8, 10, 9, 0.84)' }}
    >
      <div
        className="w-full max-w-3xl max-h-[85vh] flex flex-col border border-[#c7bca3]/30 text-[#ece6d8]"
        style={{ backgroundColor: '#121714' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#c7bca3]/15">
          <div>
            <h2 className="text-lg font-bold">
              {isAr ? 'الحقيبة المدرسية والخريطة' : 'School Bag & Map'}
            </h2>
            <p className="text-xs text-[#c7bca3]/70 tabular-nums mt-0.5">
              {isAr
                ? `السعة: ${progress.inventory.length} / ${progress.maxInventorySlots} · بطارية المصباح: ${Math.round(progress.battery)}%`
                : `Capacity: ${progress.inventory.length} / ${progress.maxInventorySlots} · Battery: ${Math.round(progress.battery)}%`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-9 h-9 flex items-center justify-center border border-[#c7bca3]/25 hover:border-[#d99a4e] hover:text-[#d99a4e] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap border-b border-[#c7bca3]/15 px-6 gap-4 text-sm">
          {[
            ['items', isAr ? 'الأدوات' : 'Items'],
            ['docs', isAr ? 'المستندات' : 'Documents'],
            ['tapes', isAr ? 'التسجيلات' : 'Tapes'],
            ['quests', isAr ? 'المهام والأسرار' : 'Quests'],
            ['map', isAr ? 'الخريطة' : 'School Map'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`bag-tab-${id}`}
              onClick={() => setTab(id as InventoryTab)}
              className={`py-3 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'border-[#d99a4e] text-[#d99a4e] font-semibold'
                  : 'border-transparent text-[#c7bca3]/75 hover:text-[#ece6d8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto horror-scroll p-6">
          {tab === 'items' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {progress.inventory.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 border border-[#c7bca3]/20 flex flex-col justify-between gap-2"
                  style={{ backgroundColor: 'rgba(24, 31, 27, 0.7)' }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-[#ece6d8]">
                        {item.name[lang]}
                      </span>
                      <span className="font-mono-tab text-xs text-[#d99a4e]">
                        x{item.quantity}
                      </span>
                    </div>
                    <p className="text-xs text-[#c7bca3]/80 mt-1 leading-relaxed">
                      {item.description[lang]}
                    </p>
                  </div>
                  {item.id === 'battery' && (
                    <button
                      type="button"
                      onClick={onUseBattery}
                      className="self-start px-3 py-1 text-xs font-semibold bg-[#d99a4e] text-[#0f1311] hover:bg-[#e5aa62] cursor-pointer"
                    >
                      {isAr ? 'استخدام البطارية (+50%)' : 'Use Battery (+50%)'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'docs' && (
            <div className="space-y-4">
              {docEntry ? (
                <div className="p-5 border border-[#d99a4e]/40" style={{ backgroundColor: '#1b201c' }}>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-bold text-base text-[#f2ece0]">{docEntry.title[lang]}</h3>
                      <p className="text-xs text-[#c7bca3]/70 font-mono-tab mt-0.5">
                        {docEntry.dateHijri} · {docEntry.author[lang]}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveDoc(null)}
                      className="text-xs text-[#d99a4e] hover:underline cursor-pointer"
                    >
                      {isAr ? 'القائمة' : 'List'}
                    </button>
                  </div>
                  <p className="text-sm text-[#ece6d8] leading-loose whitespace-pre-line">
                    {docEntry.body[lang]}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {DOCUMENTS.filter((d) => progress.documentsRead.includes(d.id)).length === 0 ? (
                    <p className="text-sm text-[#c7bca3]/70">
                      {isAr ? 'لم تعثر على أي مستندات بعد.' : 'No documents collected yet.'}
                    </p>
                  ) : (
                    DOCUMENTS.filter((d) => progress.documentsRead.includes(d.id)).map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setActiveDoc(doc.id)}
                        className="w-full p-3 text-start border border-[#c7bca3]/20 hover:border-[#d99a4e] cursor-pointer"
                      >
                        <div className="font-semibold text-sm">{doc.title[lang]}</div>
                        <div className="text-xs text-[#c7bca3]/65 font-mono-tab mt-0.5">
                          {doc.dateHijri} · {doc.author[lang]}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'tapes' && (
            <div className="space-y-4">
              {recEntry ? (
                <div className="p-5 border border-[#d99a4e]/40" style={{ backgroundColor: '#1b201c' }}>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-bold text-base text-[#f2ece0]">{recEntry.title[lang]}</h3>
                      <p className="text-xs text-[#c7bca3]/70 font-mono-tab mt-0.5">
                        {recEntry.speaker[lang]} · {recEntry.dateHijri}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveRec(null)}
                      className="text-xs text-[#d99a4e] hover:underline cursor-pointer"
                    >
                      {isAr ? 'القائمة' : 'List'}
                    </button>
                  </div>
                  <p className="text-sm text-[#ece6d8] leading-loose mb-4">
                    {recEntry.transcript[lang]}
                  </p>
                  <button
                    type="button"
                    onClick={() => onPlayRecording(recEntry.id)}
                    className="px-4 py-1.5 text-xs font-semibold bg-[#d99a4e] text-[#0f1311] cursor-pointer"
                  >
                    {isAr ? 'إعادة تشغيل الشريط' : 'Replay Tape'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {RECORDINGS.filter((r) => progress.recordingsHeard.includes(r.id)).length === 0 ? (
                    <p className="text-sm text-[#c7bca3]/70">
                      {isAr ? 'لم تعثر على أي أشرطة تسجيل بعد.' : 'No cassette tapes discovered yet.'}
                    </p>
                  ) : (
                    RECORDINGS.filter((r) => progress.recordingsHeard.includes(r.id)).map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => {
                          setActiveRec(rec.id);
                          onPlayRecording(rec.id);
                        }}
                        className="w-full p-3 text-start border border-[#c7bca3]/20 hover:border-[#d99a4e] cursor-pointer"
                      >
                        <div className="font-semibold text-sm">{rec.title[lang]}</div>
                        <div className="text-xs text-[#c7bca3]/65 font-mono-tab mt-0.5">
                          {rec.speaker[lang]} · {rec.dateHijri}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'quests' && (
            <div className="space-y-2.5">
              {SIDE_QUESTS.map((sq) => {
                let count = 0;
                if (sq.id === 'sq_exams') count = progress.foundExams.length;
                if (sq.id === 'sq_recordings') count = progress.recordingsHeard.length;
                if (sq.id === 'sq_room12') count = progress.room12Unlocked ? 1 : 0;
                if (sq.id === 'sq_photos') count = progress.foundPhotos.length;
                if (sq.id === 'sq_missing') count = progress.foundMissingFiles.length;
                if (sq.id === 'sq_unmapped') count = progress.secretRoomUnlocked ? 1 : 0;
                const done = count >= sq.targetCount;
                return (
                  <div
                    key={sq.id}
                    className="p-3.5 border border-[#c7bca3]/20 flex items-center justify-between"
                  >
                    <div>
                      <div className={`font-semibold text-sm ${done ? 'text-[#d99a4e]' : 'text-[#ece6d8]'}`}>
                        {sq.title[lang]}
                      </div>
                      <div className="text-xs text-[#c7bca3]/75 mt-0.5">{sq.description[lang]}</div>
                    </div>
                    <span className="font-mono-tab text-sm text-[#c7bca3]">
                      {Math.min(count, sq.targetCount)}/{sq.targetCount}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'map' && (
            <div className="space-y-4">
              {/* Floor Selector + Live Position Summary */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-2">
                  {([2, 1, 0, -1] as FloorLevel[]).map((fl) => {
                    const active = mapFloor === fl;
                    const isHere = playerFloor === fl;
                    return (
                      <button
                        key={fl}
                        type="button"
                        data-testid={`map-floor-${fl}`}
                        onClick={() => setMapFloor(fl)}
                        className={`px-3 py-1.5 text-xs border cursor-pointer transition-colors flex items-center gap-1.5 ${
                          active
                            ? 'border-[#d99a4e] bg-[#d99a4e]/20 text-[#f2ece0] font-semibold'
                            : 'border-[#c7bca3]/25 text-[#c7bca3]/80 hover:border-[#c7bca3]/50'
                        }`}
                      >
                        <span className="font-mono-tab text-[#d99a4e]">{FLOOR_LABELS[fl].code}</span>
                        <span>{FLOOR_LABELS[fl][lang]}</span>
                        {isHere && <MapPin className="w-3 h-3 text-[#d99a4e]" />}
                      </button>
                    );
                  })}
                </div>
                <div className="text-xs text-[#c7bca3]/85 font-mono-tab tabular-nums">
                  {currentZone.name[lang]} ({Math.round(progress.position.x)}, {Math.round(progress.position.z)})
                </div>
              </div>

              {/* Architectural SVG Blueprint */}
              <div
                className="border border-[#c7bca3]/25 p-3 flex flex-col items-center"
                style={{ backgroundColor: '#0e1310' }}
              >
                <svg
                  viewBox="-25.5 -25.5 51 54.5"
                  className="w-full max-w-[460px] h-auto select-none"
                  role="img"
                  aria-label={isAr ? 'مخطط المدرسة الهندسي' : 'School Architectural Floor Plan'}
                >
                  {/* Grid reference lines */}
                  <rect x="-24.5" y="-24.5" width="49" height="49" fill="#131915" stroke="#39443c" strokeWidth="0.25" />

                  {orderedZones.map((zone) => {
                    const w = zone.maxX - zone.minX;
                    const h = zone.maxZ - zone.minZ;
                    const cx = (zone.minX + zone.maxX) / 2;
                    const cz = (zone.minZ + zone.maxZ) / 2;
                    const isCurrent = currentZone.id === zone.id && playerFloor === mapFloor;
                    const locked = isZoneLocked(zone.id);
                    const isCorridor = zone.id.includes('corridor') || zone.id === 'basement_main' || zone.id === 'rooftop';
                    const isYard = zone.id === 'inner_courtyard';
                    const isStairZone = zone.id === 'roof_stairs';

                    const fill = isCurrent
                      ? 'rgba(217, 154, 78, 0.24)'
                      : locked
                        ? 'rgba(142, 42, 35, 0.22)'
                        : isYard
                          ? 'rgba(42, 58, 46, 0.25)'
                          : isCorridor
                            ? '#161f1a'
                            : '#1c2620';

                    const stroke = isCurrent
                      ? '#d99a4e'
                      : locked
                        ? '#c65448'
                        : '#5a685e';

                    const rawLabel = zone.name[lang]
                      .split('–')[0]
                      .replace(/\(مغلق.*?\)/, '')
                      .replace(/\(Sealed.*?\)/i, '')
                      .trim();
                    const words = rawLabel.split(' ');
                    const splitTwoLines = words.length >= 3 && h >= 5.5 && w <= 12;
                    const line1 = splitTwoLines ? words.slice(0, Math.ceil(words.length / 2)).join(' ') : rawLabel;
                    const line2 = splitTwoLines ? words.slice(Math.ceil(words.length / 2)).join(' ') : '';
                    const longestLine = Math.max(line1.length, line2.length, 4);
                    const fontSize = Math.min(h < 3.5 ? 0.92 : 1.18, Math.max(0.72, (w * 1.48) / longestLine));
                    const labelX = zone.id === 'counselor_room' && mapFloor === 0 ? cx + 1.55 : cx;

                    return (
                      <g key={zone.id}>
                        <rect
                          x={zone.minX}
                          y={zone.minZ}
                          width={w}
                          height={h}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isCurrent ? 0.35 : 0.2}
                          strokeDasharray={locked ? '0.6 0.4' : undefined}
                        />
                        {!isCorridor && !isStairZone && (
                          <text
                            x={labelX}
                            y={cz + (locked ? -0.65 : line2 ? -0.3 : 0.3)}
                            textAnchor="middle"
                            fill={isCurrent ? '#f4e6cf' : locked ? '#e59a90' : '#c7bca3'}
                            fontSize={fontSize}
                            fontWeight={isCurrent ? '700' : '500'}
                          >
                            <tspan x={labelX} dy="0">{line1}</tspan>
                            {line2 && <tspan x={labelX} dy={fontSize * 1.25}>{line2}</tspan>}
                          </text>
                        )}
                        {locked && (
                          <text
                            x={labelX}
                            y={cz + (line2 ? 1.75 : 1.25)}
                            textAnchor="middle"
                            fill="#e06a5c"
                            fontSize="0.95"
                          >
                            {isAr ? 'مغلق' : 'LOCKED'}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* 2nd Floor Open Atrium Void */}
                  {mapFloor === 1 && (
                    <g>
                      <rect
                        x="-10"
                        y="-10"
                        width="20"
                        height="20"
                        fill="#0b0f0d"
                        stroke="#46544c"
                        strokeWidth="0.22"
                        strokeDasharray="0.7 0.5"
                      />
                      <text x="0" y="0.4" textAnchor="middle" fill="#6f8076" fontSize="1.2">
                        {isAr ? 'فراغ الساحة الداخلية' : 'Open Courtyard Below'}
                      </text>
                    </g>
                  )}

                  {/* Stairwell Connectors */}
                  {mapFloor === 0 && (
                    <>
                      <rect x="6" y="10" width="3.2" height="6" fill="rgba(110, 166, 143, 0.18)" stroke="#6ea68f" strokeWidth="0.2" />
                      <text x="7.6" y="13.3" textAnchor="middle" fill="#8fd3b7" fontSize="1.1">▲ 2F</text>
                      <rect x="-23.6" y="-15.2" width="2.8" height="4.2" fill="rgba(110, 166, 143, 0.18)" stroke="#6ea68f" strokeWidth="0.2" />
                      <text x="-22.2" y="-12.8" textAnchor="middle" fill="#8fd3b7" fontSize="0.92">▼ B1</text>
                    </>
                  )}
                  {mapFloor === 1 && (
                    <>
                      <rect x="6" y="10" width="3.2" height="6" fill="rgba(110, 166, 143, 0.18)" stroke="#6ea68f" strokeWidth="0.2" />
                      <text x="7.6" y="13.3" textAnchor="middle" fill="#8fd3b7" fontSize="1.1">▼ 1F</text>
                      <rect x="-13.8" y="13.8" width="3.4" height="7.4" fill="rgba(110, 166, 143, 0.18)" stroke="#6ea68f" strokeWidth="0.2" />
                      <text x="-12.1" y="17.8" textAnchor="middle" fill="#8fd3b7" fontSize="1.0">▲ RF</text>
                    </>
                  )}
                  {mapFloor === 2 && (
                    <>
                      <rect x="-13.8" y="13.8" width="3.4" height="7.4" fill="rgba(110, 166, 143, 0.18)" stroke="#6ea68f" strokeWidth="0.2" />
                      <text x="-12.1" y="17.8" textAnchor="middle" fill="#8fd3b7" fontSize="1.0">▼ 2F</text>
                    </>
                  )}
                  {mapFloor === -1 && (
                    <>
                      <rect x="-20.5" y="-21.5" width="3" height="8" fill="rgba(110, 166, 143, 0.18)" stroke="#6ea68f" strokeWidth="0.2" />
                      <text x="-19" y="-17.2" textAnchor="middle" fill="#8fd3b7" fontSize="1.0">▲ 1F</text>
                    </>
                  )}

                  {/* Khalid Live Player Marker + Heading */}
                  {playerFloor === mapFloor && (
                    <g transform={`translate(${progress.position.x}, ${progress.position.z}) rotate(${playerYawDeg})`}>
                      <circle cx="0" cy="0" r="1.15" fill="rgba(217, 154, 78, 0.28)" />
                      <polygon points="0,-1.25 0.78,0.85 0,0.35 -0.78,0.85" fill="#d99a4e" stroke="#0f1311" strokeWidth="0.18" />
                    </g>
                  )}
                </svg>

                {/* Architectural Legend (no pill chips) */}
                <div className="w-full mt-3 pt-3 border-t border-[#c7bca3]/15 flex flex-wrap items-center justify-between gap-3 text-xs text-[#c7bca3]/85">
                  <div className="flex items-center gap-4 flex-wrap">
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block w-3 h-3 border border-[#d99a4e] bg-[#d99a4e]/30" />
                      {isAr ? 'موقعك الحالي' : 'Your Location'}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#e06a5c]" />
                      {isAr ? 'غرفة مقفلة' : 'Locked Room'}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block w-3 h-3 border border-[#6ea68f] bg-[#6ea68f]/20" />
                      {isAr ? 'الدرج' : 'Stairwell'}
                    </span>
                  </div>
                  <span className="font-mono-tab text-[#c7bca3]/60">
                    {isAr ? 'متوسطة النور – 1428 هـ' : 'Al-Noor Middle School – 1428 AH'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
