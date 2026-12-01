import { faithServices } from "../game/faith";
import React, { useLayoutEffect, useRef, useState } from "react";
import {
  ChevronDown, ChevronUp, Cloud, CloudLightning, CloudRain, Compass,
  Crosshair, Eye, LocateFixed, Lock, Moon, Move, Pause, Play, RefreshCw,
  RotateCcw, RotateCw, Shield, ShieldAlert, Sliders, Sun, Sunrise, Sunset,
  Unlock, Wind, X, Zap, ZoomIn, ZoomOut,
} from "lucide-react";
import { CRIME_UNLOCK_MIN_POP } from "../game/catalog";
import { formatTimeOfDay, isNightTime, type GameState, type WeatherKind } from "../game/simulation";
import type { CameraMode } from "../game/worldRenderer";
import { Button, Tabs } from "./ui";
import "./reportControls.css";

export type ViewEnvTab = "weather" | "camera" | "defense";

interface ViewEnvPanelProps {
  activeTab: ViewEnvTab;
  state: GameState;
  cameraMode: CameraMode;
  autoSpin: boolean;
  attackSeverity: number;
  onChangeCameraMode: (mode: CameraMode) => void;
  onSpinLeft: () => void;
  onSpinRight: () => void;
  onToggleAutoSpin: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRecentre: () => void;
  onSetTimeOfDay: (hour: number) => void;
  onToggleTimeLocked: () => void;
  onSetWeather: (weather: WeatherKind) => void;
  onToggleWeatherLocked: () => void;
  onSetWeatherIntensity: (val: number) => void;
  onSetWindSpeed: (val: number) => void;
  onTriggerLightning: () => void;
  onChangeAttackSeverity: (severity: number) => void;
  onLaunchAttack: (severity: number) => void;
  onClearAttack: () => void;
  onToggleGodCrime?: () => void;
  onTriggerCrime?: () => void;
}

const weatherPresets = [
  { id: "clear", label: "Sunny", icon: Sun },
  { id: "cloudy", label: "Cloudy", icon: Cloud },
  { id: "rain", label: "Rain", icon: CloudRain },
  { id: "storm", label: "Storm", icon: CloudLightning },
] as const;

const timePresets = [
  { label: "Dawn", hour: 6.2, icon: Sunrise },
  { label: "Day", hour: 12, icon: Sun },
  { label: "Sunset", hour: 18.2, icon: Sunset },
  { label: "Night", hour: 23, icon: Moon },
];

const cameraModes = [
  { id: "pan", label: "Pan", icon: Move },
  { id: "orbit", label: "Orbit", icon: Compass },
  { id: "walk", label: "Walk", icon: Eye },
] as const;

export function ViewEnvTabs({ activeTab, onChangeTab }: {
  activeTab: ViewEnvTab;
  onChangeTab: (tab: ViewEnvTab) => void;
}) {
  return (
    <Tabs label="View sections" className="ui-studio-tabs" idPrefix="view-studio" value={activeTab} onChange={onChangeTab}
      items={[
        { id: "weather", label: "Weather", icon: <Sun size={16} aria-hidden="true" /> },
        { id: "camera", label: "Camera", icon: <Compass size={16} aria-hidden="true" /> },
        { id: "defense", label: "Defense", icon: <Shield size={16} aria-hidden="true" /> },
      ]}
    />
  );
}

function StudioRange({ label, readout, min, max, step, value, onChange, showReadout = true }: {
  label: string;
  readout: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  showReadout?: boolean;
}) {
  return (
    <label className="ui-studio-range">
      {showReadout && <span><strong>{label}</strong><small aria-hidden="true">{readout}</small></span>}
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label}
        aria-valuetext={readout} onChange={event => onChange(Number(event.currentTarget.value))} />
    </label>
  );
}

export function ViewEnvPanel(props: ViewEnvPanelProps) {
  const [advanced, setAdvanced] = useState(false);
  const [defenseControls, setDefenseControls] = useState(false);
  const { state, activeTab, attackSeverity } = props;
  const tabBody = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const scroll = tabBody.current?.closest<HTMLElement>(".ui-sheet-body");
    if (scroll) scroll.scrollTop = 0;
  }, [activeTab]);
  const god = state.mode === "god";
  const m = state.metrics;
  const time = state.timeOfDay ?? 10.5;
  const night = isNightTime(time);
  const intensity = state.weatherIntensity ?? 1;
  const wind = state.windSpeed ?? 1;
  const wave = state.activeAttack;
  const sky = weatherPresets.find(p => p.id === state.weather) ?? weatherPresets[0];
  const SkyIcon = sky.icon;
  const clearLift = state.weatherLocked ? 0 : Math.round(faithServices(state).clearWeatherBonus*100);
  const roster = [
    ["Soldiers", m.soldiersCount], ["Tanks", m.tanksCount], ["Naval", m.navalBoatsCount],
    ["Police", m.copsCount], ["SWAT", m.swatCount], ["Total", m.totalDefenders],
  ] as const;
  return (
    <div ref={tabBody} className="ui-studio-stack ui-view-panel" role="tabpanel" id={"view-studio-panel-" + activeTab}
      aria-labelledby={"view-studio-tab-" + activeTab} tabIndex={0}>
      {activeTab === "weather" && <>
        <section className="ui-panel-card">
          <div className="ui-studio-heading">
            <h3>Sky</h3>
            {god
              ? <Button small label={state.weatherLocked ? "Locked" : "Auto"} aria-label="Lock weather" aria-pressed={state.weatherLocked}
                  icon={state.weatherLocked ? <Lock size={16} aria-hidden="true" /> : <Unlock size={16} aria-hidden="true" />}
                  onClick={props.onToggleWeatherLocked} />
              : <span className="ui-tag"><SkyIcon size={16} aria-hidden="true" />{sky.label}</span>}
          </div>
          {god ? <div className="ui-studio-grid ui-studio-grid-four" role="group" aria-label="Weather presets">
            {weatherPresets.map(({id, label, icon: Icon}) => <Button key={id} small label={label}
              icon={<Icon size={16} aria-hidden="true" />} variant={state.weather === id ? "primary" : "secondary"}
              aria-pressed={state.weather === id} onClick={() => props.onSetWeather(id)} />)}
          </div> : <p>Weather changes automatically.</p>}
          {clearLift > 0 && <p>Faith services add {clearLift} percentage points to clear skies.</p>}
        </section>
        <section className="ui-panel-card">
          <div className="ui-studio-heading">
            <div className="ui-view-clock-heading">
              <h3>Time of day</h3>
              {god && <span aria-hidden="true">{formatTimeOfDay(time)}</span>}
            </div>
            {god
              ? <Button small label={state.timeLocked ? "Frozen" : "Live"} aria-label="Freeze time" aria-pressed={state.timeLocked}
                  icon={state.timeLocked ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                  onClick={props.onToggleTimeLocked} />
              : <span className="ui-tag">{night ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}{formatTimeOfDay(time)}</span>}
          </div>
          {god ? <>
            <StudioRange label="Time of day slider" readout={formatTimeOfDay(time)} min={0} max={23.9} step={0.1}
              value={time} onChange={props.onSetTimeOfDay} showReadout={false} />
            <div className="ui-studio-grid ui-studio-grid-four" role="group" aria-label="Time presets">
              {timePresets.map(({label, hour, icon: Icon}) => <Button key={label} small label={label}
                icon={<Icon size={16} aria-hidden="true" />} onClick={() => props.onSetTimeOfDay(hour)} />)}
            </div>
          </> : <p>The island clock advances during play.</p>}
        </section>
        <section className="ui-panel-card">
          <Button small block label="Advanced" aria-expanded={advanced} aria-controls="view-weather-advanced"
            icon={advanced ? <ChevronUp size={16} aria-hidden="true" /> : <Sliders size={16} aria-hidden="true" />}
            onClick={() => setAdvanced(!advanced)} />
          <div className="ui-studio-stack" id="view-weather-advanced" hidden={!advanced}>
            {god ? <>
              <div className="ui-view-advanced-ranges">
                <StudioRange label="Intensity" readout={Math.round(intensity * 100) + "%"} min={0.3} max={1.5}
                  step={0.05} value={intensity} onChange={props.onSetWeatherIntensity} />
                <StudioRange label="Wind speed" readout={wind.toFixed(1) + "×"} min={0.2} max={2.5}
                  step={0.1} value={wind} onChange={props.onSetWindSpeed} />
              </div>
              <Button small block icon={<Zap size={16} aria-hidden="true" />} label="Trigger lightning"
                onClick={props.onTriggerLightning} />
            </> : <p><Wind size={16} aria-hidden="true" />Wind {wind.toFixed(1)}× · Intensity {Math.round(intensity * 100)}%</p>}
          </div>
        </section>
        {night && m.crimeUnlocked && <div className="ui-panel-card">Night crime surge active (+45% risk)</div>}
      </>}
      {activeTab === "camera" && <section className="ui-panel-card">
        <h3>Camera controls</h3>
        <div className="ui-studio-grid" role="group" aria-label="Camera mode">
          {cameraModes.map(({id, label, icon: Icon}) => <Button key={id} small label={label}
            icon={<Icon size={16} aria-hidden="true" />} aria-pressed={props.cameraMode === id}
            variant={props.cameraMode === id ? "primary" : "secondary"} onClick={() => props.onChangeCameraMode(id)} />)}
        </div>
        <div className="ui-studio-grid" role="group" aria-label="Camera rotation">
          <Button small label="−45°" aria-label="Rotate left 45°" icon={<RotateCcw size={16} aria-hidden="true" />} onClick={props.onSpinLeft} />
          <Button small label="360°" aria-label="Auto-orbit 360°" icon={<RefreshCw size={16} aria-hidden="true" />}
            aria-pressed={props.autoSpin} variant={props.autoSpin ? "primary" : "secondary"} onClick={props.onToggleAutoSpin} />
          <Button small label="+45°" aria-label="Rotate right 45°" icon={<RotateCw size={16} aria-hidden="true" />} onClick={props.onSpinRight} />
        </div>
        <div className="ui-studio-grid" role="group" aria-label="Camera zoom and position">
          <Button small label="Zoom in" icon={<ZoomIn size={16} aria-hidden="true" />} onClick={props.onZoomIn} />
          <Button small label="Zoom out" icon={<ZoomOut size={16} aria-hidden="true" />} onClick={props.onZoomOut} />
          <Button small label="Center" icon={<LocateFixed size={16} aria-hidden="true" />} onClick={props.onRecentre} />
        </div>
      </section>}
      {activeTab === "defense" && <>
        <section className="ui-panel-card">
          <div className="ui-studio-heading"><h3>Defense readiness</h3><span className="ui-tag">{m.defenseRating}% ready</span></div>
          <meter min={0} max={100} value={m.defenseRating} low={35} high={75} optimum={100} aria-label="Defense readiness" />
          <p>Power {m.defensePower.toLocaleString()} · Target {m.requiredDefensePower.toLocaleString()}</p>
          <dl className="ui-studio-grid ui-defense-roster">
            {roster.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value.toLocaleString()}</dd></div>)}
          </dl>
          <p>Military and naval bases supply most defense. Police and SWAT help during raids.</p>
          {wave && <div className="ui-studio-warning">
            <ShieldAlert size={18} aria-hidden="true" />
            <p><strong>Wave active</strong> · {wave.units.length} enemies · {wave.defenders.length} defenders<br />
              Lost buildings {wave.buildingsDestroyed} · Casualties {wave.casualties}</p>
          </div>}
        </section>
        {god ? <section className="ui-panel-card">
          <Button small block label={defenseControls ? "Hide controls" : "Defense controls"}
            icon={defenseControls ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
            aria-expanded={defenseControls} aria-controls="view-defense-controls" onClick={() => setDefenseControls(!defenseControls)} />
          <div id="view-defense-controls" className="ui-studio-stack" hidden={!defenseControls}>
            <StudioRange label="Attack severity" readout={"Lv " + attackSeverity.toFixed(1)} min={1} max={5} step={0.5}
              value={attackSeverity} onChange={props.onChangeAttackSeverity} />
            <div className="ui-studio-actions">
              <Button small variant="danger-solid" icon={<Crosshair size={16} aria-hidden="true" />}
                label={wave ? "Reinforce" : "Launch attack"} onClick={() => props.onLaunchAttack(attackSeverity)} />
              {wave && <Button small label="Call off" icon={<X size={16} aria-hidden="true" />} onClick={props.onClearAttack} />}
            </div>
            {props.onToggleGodCrime && <>
              <Button small label="Crime & police prowls" icon={<Shield size={16} aria-hidden="true" />}
                aria-pressed={state.godCrimeEnabled} variant={state.godCrimeEnabled ? "primary" : "secondary"}
                onClick={props.onToggleGodCrime} />
              {state.godCrimeEnabled && <>
                <p>{m.crimeRate}% risk · {state.crimeIncidents.length} prowling</p>
                {props.onTriggerCrime && <Button small label="Trigger crime" icon={<ShieldAlert size={16} aria-hidden="true" />} onClick={props.onTriggerCrime} />}
              </>}
            </>}
          </div>
        </section> : <>
          <section className="ui-panel-card">
            <h3>Crime &amp; police</h3>
            <p>{m.crimeUnlocked
              ? m.crimeRate + "% risk. Keep homes covered by police to reduce crime."
              : "Crime can appear after " + CRIME_UNLOCK_MIN_POP.toLocaleString() + " residents. Staff police before then."}</p>
          </section>
          <section className="ui-panel-card">
            <h3>Military readiness</h3>
            <p>{m.defenseUnlocked
              ? "Stage " + state.currentStage + " · Severity " + m.stageAttackSeverity.toFixed(1)
              : "Build military bases and police to prepare for raids."}</p>
          </section>
        </>}
      </>}
    </div>
  );
}
