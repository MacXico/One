import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Eye, RotateCcw, Save, X } from 'lucide-react';
import {
  CLOSE_CATCH_RADIUS_M,
  FIELD_PRESET_LABELS,
  INNER_CIRCLE_RADIUS_M,
  PITCH_CENTER_Y,
  STRIKER_STUMPS_Y,
  clampToBoundary,
  getPresetFieldCoords,
  getStadiumById,
  validateField,
  type BatterInningsStats,
  type BattingHand,
  type FieldPresetId,
  type FielderCoord,
  type StadiumId,
  type TeamSide,
} from '@pitchcraft/engine';
import { useProfileStore } from '../store/profileStore';
import { STADIUM_PREVIEW_PALETTES } from '../lib/formatters';
import { hapticImpact, hapticNotify, hapticSelection } from '../lib/haptics';
import { soundEngine } from '../audio/soundEngine';

interface FieldEditorModalProps {
  open: boolean;
  stadiumId: StadiumId;
  isPowerplay: boolean;
  strikerHand: BattingHand;
  bowlingSide: TeamSide;
  activePreset: FieldPresetId;
  activeCoords: FielderCoord[];
  strikerStats?: BatterInningsStats;
  onApplyField: (preset: FieldPresetId, customCoords?: FielderCoord[]) => void;
  onClose: () => void;
}

const BUILTIN_PRESETS: readonly FieldPresetId[] = [
  'POWERPLAY_ATTACK',
  'BALANCED',
  'DEATH_BOUNDARY',
  'SPIN_TRAP',
  'OFF_SIDE_RING',
  'ALL_OUT_ATTACK',
  'TEST_THREE_SLIPS',
  'BODYLINE_LEG_TRAP',
  'YORKER_STRAIGHT_SCREEN',
  'LEFT_HANDER_SPIN_CAGE',
  'SINGLE_SAVER_RING',
];

const CUSTOM_SLOTS: readonly ('CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3')[] = [
  'CUSTOM_1',
  'CUSTOM_2',
  'CUSTOM_3',
];

export function FieldEditorModal({
  open,
  stadiumId,
  isPowerplay,
  strikerHand,
  bowlingSide,
  activePreset,
  activeCoords,
  strikerStats,
  onApplyField,
  onClose,
}: FieldEditorModalProps) {
  const customFields = useProfileStore((s) => s.profile.customFields);
  const setCustomFieldSlot = useProfileStore((s) => s.setCustomFieldSlot);
  const showWagonPref = useProfileStore((s) => s.profile.settings.showWagonWheelInFieldEditor);
  const updateSettings = useProfileStore((s) => s.updateSettings);

  const [selectedPreset, setSelectedPreset] = useState<FieldPresetId>(activePreset);
  const [coords, setCoords] = useState<FielderCoord[]>(() => activeCoords.map((c) => ({ ...c })));
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [snapMessage, setSnapMessage] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState<number>(0);
  const [savingSlot, setSavingSlot] = useState<'CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3'>('CUSTOM_1');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const dragStartCoordsRef = useRef<FielderCoord[] | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedPreset(activePreset);
    setCoords(activeCoords.map((c) => ({ ...c })));
    setSnapMessage(null);
    setSavedNotice(null);
  }, [open, activePreset, activeCoords]);

  const stadium = useMemo(() => getStadiumById(stadiumId), [stadiumId]);
  const palette = STADIUM_PREVIEW_PALETTES[stadiumId];

  const validation = useMemo(
    () => validateField(coords, isPowerplay, strikerHand, stadium),
    [coords, isPowerplay, strikerHand, stadium]
  );

  if (!open) return null;

  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = Math.max(stadium.straightBoundaryM, stadium.squareBoundaryM);
  const scale = 136 / maxR; // px per meter

  // World (0, PITCH_CENTER_Y) sits at SVG center. Looking down from above:
  // +x (RHB off) -> right, +y (toward bowler) -> DOWN on screen so batter is near top facing straight down.
  const worldToSvg = (wx: number, wy: number) => ({
    sx: cx + wx * scale,
    sy: cy + (wy - PITCH_CENTER_Y) * scale,
  });

  const svgToWorld = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: PITCH_CENTER_Y };
    const rect = svg.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * size;
    const vy = ((clientY - rect.top) / rect.height) * size;
    return {
      x: Number(((vx - cx) / scale).toFixed(1)),
      y: Number(((vy - cy) / scale + PITCH_CENTER_Y).toFixed(1)),
    };
  };

  const handleSelectPreset = (presetId: FieldPresetId) => {
    soundEngine.playUiTick();
    void hapticSelection();
    setSelectedPreset(presetId);
    setSnapMessage(null);
    const customMap = {
      CUSTOM_1: customFields.CUSTOM_1.coords,
      CUSTOM_2: customFields.CUSTOM_2.coords,
      CUSTOM_3: customFields.CUSTOM_3.coords,
    };
    const presetCoords = getPresetFieldCoords(presetId, strikerHand, customMap);
    setCoords(presetCoords.map((c) => ({ ...c })));
    if (presetId === 'CUSTOM_1' || presetId === 'CUSTOM_2' || presetId === 'CUSTOM_3') {
      setSavingSlot(presetId);
    }
  };

  const handlePointerDownFielder = (id: string, e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartCoordsRef.current = coords.map((c) => ({ ...c }));
    setDraggingId(id);
    setSnapMessage(null);
    void hapticSelection();
  };

  const handlePointerMoveFielder = (id: string, e: React.PointerEvent<SVGGElement>) => {
    if (draggingId !== id) return;
    const world = svgToWorld(e.clientX, e.clientY);
    const current = coords.find((f) => f.id === id);
    if (!current) return;
    const clamped = clampToBoundary({ ...current, x: world.x, y: world.y }, stadium, 2.5);
    setCoords((prev) => prev.map((f) => (f.id === id ? clamped : f)));
  };

  const handlePointerUpFielder = (id: string, e: React.PointerEvent<SVGGElement>) => {
    if (draggingId !== id) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    setDraggingId(null);

    const check = validateField(coords, isPowerplay, strikerHand, stadium);
    if (!check.valid && dragStartCoordsRef.current) {
      const msg = check.violations[0]?.message ?? 'Illegal ICC field position.';
      setCoords(dragStartCoordsRef.current);
      setSnapMessage(msg);
      setShakeKey((k) => k + 1);
      void hapticNotify('ERROR');
    } else {
      setSnapMessage(null);
      void hapticImpact('LIGHT');
    }
    dragStartCoordsRef.current = null;
  };

  const handleSaveToSlot = async (slotId: 'CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3') => {
    const check = validateField(coords, isPowerplay, strikerHand, stadium);
    if (!check.valid) {
      setSnapMessage(check.violations[0]?.message ?? 'Fix ICC violations before saving.');
      setShakeKey((k) => k + 1);
      void hapticNotify('ERROR');
      return;
    }
    await setCustomFieldSlot(slotId, `Custom ${slotId.slice(-1)}`, coords);
    setSelectedPreset(slotId);
    setSavingSlot(slotId);
    setSavedNotice(`Saved to ${slotId}`);
    soundEngine.playUiTick();
    void hapticNotify('SUCCESS');
    window.setTimeout(() => setSavedNotice(null), 2000);
  };

  const handleApply = () => {
    const check = validateField(coords, isPowerplay, strikerHand, stadium);
    if (!check.valid) {
      setSnapMessage(check.violations[0]?.message ?? 'Illegal field.');
      setShakeKey((k) => k + 1);
      return;
    }
    soundEngine.playUiTick();
    onApplyField(selectedPreset, coords);
    onClose();
  };

  const rxBound = stadium.squareBoundaryM * scale;
  const ryBound = stadium.straightBoundaryM * scale;
  const closePos = worldToSvg(0, STRIKER_STUMPS_Y);
  const topInner = worldToSvg(0, STRIKER_STUMPS_Y);
  const botInner = worldToSvg(0, 21.34);
  const innerR = INNER_CIRCLE_RADIUS_M * scale;
  const keeperPos = worldToSvg(0, -4.5);
  const bowlerPos = worldToSvg(0, 22.8);
  const teamFill = bowlingSide === 'HOME' ? '#153e75' : '#b8292f';

  return (
    <div
      data-testid="field-editor-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Field Editor"
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-[#060d12]/88 backdrop-blur-sm"
    >
      <div className="w-full max-w-[440px] max-h-[95dvh] flex flex-col rounded-t-sheet sm:rounded-panel bg-broadcast-950 border border-border-default shadow-stage animate-sheet-enter overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-broadcast-700 bg-broadcast-900">
          <div>
            <h2 className="font-display font-extrabold text-[22px] tracking-[0.04em] uppercase text-chalk leading-none">
              FIELD EDITOR
            </h2>
            <p className="font-mono text-[10px] font-semibold tracking-[0.05em] uppercase text-willow-gold mt-0.5">
              {isPowerplay
                ? 'POWERPLAY • MAX 2 OUTSIDE 30YD'
                : 'POST-PP • MAX 5 OUTSIDE 30YD'}{' '}
              · {strikerHand}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="field-toggle-wagon-btn"
              onClick={() => void updateSettings({ showWagonWheelInFieldEditor: !showWagonPref })}
              className={`btn-detent flex items-center gap-1 h-9 px-2.5 rounded-control font-mono text-[10px] font-bold uppercase border ${
                showWagonPref
                  ? 'bg-hawkeye-cyan text-broadcast-950 border-hawkeye-cyan'
                  : 'bg-broadcast-800 text-chalk-muted border-border-subtle'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              WAGON
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Field Editor"
              className="btn-detent flex h-9 w-9 items-center justify-center rounded-control text-chalk-muted hover:bg-broadcast-800 hover:text-chalk"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2.5 scrollbar-thin">
          {/* Interactive Stadium Radar */}
          <div className="flex justify-center">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${size} ${size}`}
              data-testid="field-editor-radar"
              className="w-full max-w-[316px] aspect-square rounded-panel border border-broadcast-700 bg-broadcast-900 touch-none select-none"
            >
              {/* Oval turf boundary */}
              <ellipse
                cx={cx}
                cy={cy}
                rx={rxBound}
                ry={ryBound}
                fill={palette.turfDark}
                stroke="#f4f7f5"
                strokeWidth="2.5"
              />
              <ellipse
                cx={cx}
                cy={cy}
                rx={rxBound * 0.85}
                ry={ryBound * 0.85}
                fill={palette.turfLight}
                fillOpacity="0.45"
              />

              {/* 30-yd Powerplay stadium capsule */}
              <path
                d={`M ${topInner.sx - innerR} ${topInner.sy} A ${innerR} ${innerR} 0 0 1 ${topInner.sx + innerR} ${topInner.sy} L ${botInner.sx + innerR} ${botInner.sy} A ${innerR} ${innerR} 0 0 1 ${botInner.sx - innerR} ${botInner.sy} Z`}
                fill="none"
                stroke="#f4f7f5"
                strokeOpacity="0.65"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />

              {/* 15-yd close catching circle */}
              <circle
                cx={closePos.sx}
                cy={closePos.sy}
                r={CLOSE_CATCH_RADIUS_M * scale}
                fill="none"
                stroke="#f4f7f5"
                strokeOpacity="0.32"
                strokeWidth="1"
                strokeDasharray="3 3"
              />

              {/* Pitch strip */}
              <rect
                x={cx - 4.5}
                y={topInner.sy}
                width="9"
                height={botInner.sy - topInner.sy}
                fill={palette.clay}
                rx="1.5"
              />

              {/* Hand labels */}
              <text
                x={strikerHand === 'RHB' ? cx + rxBound - 18 : cx - rxBound + 18}
                y={cy - 44}
                textAnchor="middle"
                fill="rgba(244,247,245,0.58)"
                fontSize="8.5"
                fontFamily="JetBrains Mono"
                fontWeight="700"
              >
                OFF
              </text>
              <text
                x={strikerHand === 'RHB' ? cx - rxBound + 18 : cx + rxBound - 18}
                y={cy - 44}
                textAnchor="middle"
                fill="rgba(244,247,245,0.58)"
                fontSize="8.5"
                fontFamily="JetBrains Mono"
                fontWeight="700"
              >
                LEG
              </text>

              {/* Batter wagon wheel overlay */}
              {showWagonPref &&
                strikerStats?.wagonWheel.map((shot, idx) => {
                  const rad = (shot.angleDeg * Math.PI) / 180;
                  const dist = Math.min(maxR, shot.distanceM);
                  const end = worldToSvg(Math.sin(rad) * dist, Math.cos(rad) * dist);
                  const color =
                    shot.runs >= 6 ? '#e0a943' : shot.runs === 4 ? '#22b561' : '#c8d3cf';
                  return (
                    <line
                      key={idx}
                      x1={closePos.sx}
                      y1={closePos.sy}
                      x2={end.sx}
                      y2={end.sy}
                      stroke={color}
                      strokeOpacity="0.82"
                      strokeWidth={shot.isBoundary ? 2.2 : 1.3}
                    />
                  );
                })}

              {/* Fixed Keeper & Bowler */}
              <g>
                <circle cx={keeperPos.sx} cy={keeperPos.sy} r="7.5" fill="#0a151c" stroke="#f5b942" strokeWidth="1.5" />
                <text x={keeperPos.sx} y={keeperPos.sy + 2.6} textAnchor="middle" fill="#f5b942" fontSize="6" fontFamily="JetBrains Mono" fontWeight="700">
                  WK
                </text>
              </g>
              <g>
                <circle cx={bowlerPos.sx} cy={bowlerPos.sy} r="7.5" fill="#0a151c" stroke="#38bdf8" strokeWidth="1.5" />
                <text x={bowlerPos.sx} y={bowlerPos.sy + 2.6} textAnchor="middle" fill="#38bdf8" fontSize="6" fontFamily="JetBrains Mono" fontWeight="700">
                  BW
                </text>
              </g>

              {/* 9 draggable outfielders */}
              {coords.map((f, idx) => {
                const pos = worldToSvg(f.x, f.y);
                const isActive = draggingId === f.id;
                const codeMap: Record<string, string> = {
                  '1st slip': '1SL',
                  '2nd slip': '2SL',
                  '3rd slip': '3SL',
                  slip: 'SLP',
                  'leg slip': 'LSL',
                  gully: 'GLY',
                  'leg gully': 'LGY',
                  'silly point': 'SPT',
                  'short leg': 'SLG',
                  'short fine': 'SFN',
                  'deep fine': 'DFN',
                  'third man': '3MN',
                  'fine leg': 'FLG',
                  point: 'PNT',
                  'backward pt': 'BPT',
                  'cover point': 'CPT',
                  'deep point': 'DPT',
                  cover: 'CVR',
                  'short cover': 'SCV',
                  'extra cover': 'XCV',
                  'deep cover': 'DCV',
                  'deep extra': 'DXC',
                  'mid-off': 'MOF',
                  'mid-on': 'MON',
                  'long-off': 'LOF',
                  'long-on': 'LON',
                  'mid-wicket': 'MW',
                  'deep mid-wkt': 'DMW',
                  'square leg': 'SQL',
                  'deep square': 'DSQ',
                  'short mid-wkt': 'SMW',
                };
                const key = f.label.trim().toLowerCase();
                const words = f.label.replace(/[^a-zA-Z0-9\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
                const shortCode =
                  codeMap[key] ??
                  (words.length >= 3
                    ? (words[0]![0]! + words[1]![0]! + words[2]![0]!).toUpperCase()
                    : words.length === 2
                      ? (words[0]![0]! + words[1]!.slice(0, 2)).toUpperCase()
                      : f.label.slice(0, 3).toUpperCase());
                return (
                  <g
                    key={f.id}
                    data-testid={`fielder-token-${idx}`}
                    onPointerDown={(e) => handlePointerDownFielder(f.id, e)}
                    onPointerMove={(e) => handlePointerMoveFielder(f.id, e)}
                    onPointerUp={(e) => handlePointerUpFielder(f.id, e)}
                    onPointerCancel={(e) => handlePointerUpFielder(f.id, e)}
                    className="cursor-grab active:cursor-grabbing"
                    transform={`translate(${pos.sx}, ${pos.sy}) scale(${isActive ? 1.22 : 1})`}
                  >
                    <circle r="19" fill="transparent" />
                    <circle
                      r="11.5"
                      fill={teamFill}
                      stroke={isActive ? '#e0a943' : '#f4f7f5'}
                      strokeWidth={isActive ? 2.4 : 1.5}
                    />
                    <text
                      y="3"
                      textAnchor="middle"
                      fill="#f4f7f5"
                      fontSize="7.5"
                      fontFamily="JetBrains Mono"
                      fontWeight="700"
                      className="pointer-events-none"
                    >
                      {shortCode}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Live ICC Rule Validator Status */}
          <div
            key={shakeKey}
            data-testid="icc-validator-status"
            className={`rounded-control px-3 py-2 border flex items-center gap-2 ${
              snapMessage || !validation.valid
                ? 'bg-out-scarlet-fill border-seam-red-bright animate-illegal-shake'
                : 'bg-broadcast-900 border-border-subtle border-l-[3px] border-l-umpire-green'
            }`}
          >
            {snapMessage || !validation.valid ? (
              <>
                <AlertTriangle className="h-4 w-4 text-chalk shrink-0" />
                <span className="font-mono text-[10px] font-bold text-chalk uppercase leading-tight">
                  {snapMessage ?? validation.violations[0]?.message}
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 text-umpire-green shrink-0" />
                <span className="font-mono text-[10px] font-semibold text-chalk-secondary uppercase tabular-nums leading-tight">
                  ICC LEGAL · {validation.outsideCircleCount}/{validation.maxOutsideCircleAllowed}{' '}
                  OUTSIDE · {validation.legSideCount}/5 LEG · {validation.behindSquareLegCount}/2 BEHIND SQ
                </span>
              </>
            )}
          </div>

          {/* Custom Slots Saver */}
          <div className="rounded-control bg-broadcast-900 border border-border-subtle p-2.5">
            <div className="flex items-center justify-between mb-2">
              <span className="font-display font-bold text-[12px] tracking-[0.08em] uppercase text-chalk-muted">
                SAVE CUSTOM SLOTS
              </span>
              {savedNotice && (
                <span className="font-mono text-[10px] font-bold text-umpire-green uppercase">
                  {savedNotice}
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {CUSTOM_SLOTS.map((slot) => {
                const isSelected = selectedPreset === slot;
                return (
                  <div key={slot} className="flex flex-col gap-1">
                    <button
                      type="button"
                      data-testid={`field-load-${slot.toLowerCase()}`}
                      onClick={() => handleSelectPreset(slot)}
                      className={`btn-detent h-8 rounded-chip font-mono text-[10px] font-bold uppercase border ${
                        isSelected
                          ? 'bg-willow-gold-muted border-willow-gold text-willow-gold'
                          : 'bg-broadcast-800 border-border-subtle text-chalk-secondary'
                      }`}
                    >
                      {slot.replace('_', ' ')}
                    </button>
                    <button
                      type="button"
                      data-testid={`field-save-${slot.toLowerCase()}`}
                      onClick={() => void handleSaveToSlot(slot)}
                      className="btn-detent h-7 rounded-chip bg-broadcast-950 border border-broadcast-600 text-chalk-muted hover:text-chalk font-mono text-[9px] font-semibold uppercase flex items-center justify-center gap-1"
                    >
                      <Save className="h-2.5 w-2.5" />
                      SAVE
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 11 Named Tactical Presets */}
          <div>
            <p className="font-display font-bold text-[12px] tracking-[0.08em] uppercase text-chalk-muted mb-1.5">
              TACTICAL PRESETS (11)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {BUILTIN_PRESETS.map((presetId) => {
                const active = selectedPreset === presetId;
                return (
                  <button
                    key={presetId}
                    type="button"
                    data-testid={`field-preset-${presetId.toLowerCase()}`}
                    onClick={() => handleSelectPreset(presetId)}
                    className={`btn-detent h-8 px-2.5 rounded-chip font-mono text-[10px] font-semibold uppercase border ${
                      active
                        ? 'bg-broadcast-700 border-willow-gold text-chalk'
                        : 'bg-broadcast-800 border-border-subtle text-chalk-muted hover:text-chalk'
                    }`}
                  >
                    {FIELD_PRESET_LABELS[presetId]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="shrink-0 p-3 border-t border-broadcast-700 bg-broadcast-900 flex gap-2 pb-safe">
          <button
            type="button"
            onClick={() => handleSelectPreset(savingSlot)}
            className="btn-detent btn-slate h-11 px-3 rounded-control flex items-center justify-center gap-1.5 font-mono text-[11px] font-semibold uppercase"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            RESET
          </button>
          <button
            type="button"
            id="field-apply-btn"
            data-testid="field-apply-btn"
            onClick={handleApply}
            className="btn-detent btn-gold flex-1 h-11 rounded-control font-display font-extrabold text-[17px] tracking-[0.06em] uppercase"
          >
            APPLY FIELD
          </button>
        </div>
      </div>
    </div>
  );
}
