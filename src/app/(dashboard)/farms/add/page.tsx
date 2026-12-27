"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  Save,
  Footprints,
  PenTool,
  Locate,
  Play,
  Pause,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Ruler,
  Compass,
  Layers,
  Sparkles,
  Trash2,
} from "lucide-react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { BrowserPositionSource, assessFix, validateBoundary, type Observation, type Point } from "@/lib/maps/field-survey";
import { useFarms } from "@/hooks/use-farms";
import { useWeatherStore } from "@/stores/weather-store";
import { WaterSources } from "@/components/farms/water-sources";

const GISMapEngine = dynamic(() => import("@/components/maps/gis-map-engine"), {
  ssr: false,
  loading: () => (
    <div className="h-[440px] w-full bg-white rounded-2xl flex items-center justify-center text-slate-600 text-xs font-bold animate-pulse">
      Loading GIS Map Engine...
    </div>
  ),
});
import {
  calculateGeodesicArea,
  calculatePerimeter,
  calculateCentroid,
  toGeoJSONPolygon,
  reverseGeocodeAddress,
} from "@/lib/gis/geo-utils";

type RegistrationMode = "unselected" | "live-gps" | "manual";
type TrackingStatus = "idle" | "recording" | "paused" | "stopped" | "completed";

export default function AddFarmPage() {
  const router = useRouter();
  const { addFarm } = useFarms();
  const { updateLocation } = useWeatherStore();

  // Mode Selection
  const [selectedMode, setSelectedMode] = useState<RegistrationMode>("unselected");

  // Metadata Form State
  const [farmName, setFarmName] = useState("");
  const [locationAddress, setLocationAddress] = useState("");
  const addressRequestRef=useRef(0);
  const [soilType, setSoilType] = useState("");
  const [waterSource, setWaterSource] = useState("");
  const [irrigationDetails, setIrrigationDetails] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const requestKeyRef = useRef<string | null>(null);
  const [areaAcres, setAreaAcres] = useState<number>(0);
  const [areaHectares, setAreaHectares] = useState<number>(0);
  const [perimeterMeters, setPerimeterMeters] = useState<number>(0);
  const [distanceWalkedMeters, setDistanceWalkedMeters] = useState<number>(0);
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number }>({
    lat: 12.9716,
    lng: 77.5946,
  });
  const [geoJSONBoundary, setGeoJSONBoundary] = useState<unknown>(null);

  // Live GPS Tracking State
  const [trackingStatus, setTrackingStatus] = useState<TrackingStatus>("idle");
  const [liveTrackPoints, setLiveTrackPoints] = useState<[number, number][]>([]);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [accuracyLimit, setAccuracyLimit] = useState(1);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lng: number;
    accuracy?: number;
  } | null>(null);

  // Manual Mode Polygon Points & Manual Active State
  const [manualPolygonPoints, setManualPolygonPoints] = useState<[number, number][]>([]);
  const [isManualDrawingActive, setIsManualDrawingActive] = useState(false);
  const [reviewOpen,setReviewOpen]=useState(false);
  const [originalFixes,setOriginalFixes]=useState<Observation[]>([]);
  const sourceRef=useRef(new BrowserPositionSource());
  const lastFixRef=useRef<Observation|null>(null);
  const observationsRef=useRef<Observation[]>([]);
  const rawObservationsRef=useRef<Observation[]>([]);
  const startedAtRef=useRef<number|null>(null);
  const elapsedMsRef=useRef(0);
  const lastSignalAtRef=useRef<number|null>(null);
  const [elapsed,setElapsed]=useState(0);
  const [gpsStatus,setGpsStatus]=useState("Waiting for GPS");
  useEffect(()=>{const source=sourceRef.current;return ()=>source.stop();},[]);
  useEffect(()=>{
    if(trackingStatus!=="recording") return;
    const timer=window.setInterval(()=>{
      if(startedAtRef.current!==null) setElapsed(Math.floor((elapsedMsRef.current+Date.now()-startedAtRef.current)/1000));
      if(lastSignalAtRef.current!==null && Date.now()-lastSignalAtRef.current>20000){
        setGpsStatus("GPS signal lost");
        setGpsError("No recent GPS fix. Move outdoors and wait, or pause and resume recording.");
      }
    },1000);
    return ()=>window.clearInterval(timer);
  },[trackingStatus]);
  const stopSource=()=>{
    sourceRef.current.stop();
    if(startedAtRef.current!==null){
      elapsedMsRef.current+=Date.now()-startedAtRef.current;
      startedAtRef.current=null;
      setElapsed(Math.floor(elapsedMsRef.current/1000));
    }
  };
  const startSource=()=>{
    if(!navigator.geolocation){
      setGpsError("This browser does not support GPS. Use manual drawing instead.");
      setGpsStatus("GPS unavailable");
      setTrackingStatus("paused");
      return;
    }
    startedAtRef.current=Date.now();
    lastSignalAtRef.current=Date.now();
    setGpsError(null);setGpsStatus("Waiting for GPS");
    sourceRef.current.start(p=>{
      if(!sourceRef.current.active)return;
      if(Date.now()-p.timestamp>15000 || p.timestamp>Date.now()+5000){
        setGpsStatus("Stale GPS fix");setGpsError("Waiting for a fresh GPS reading.");return;
      }
      lastSignalAtRef.current=Date.now();
      setGpsAccuracy(p.accuracy);
      if(Number.isFinite(p.lat)&&Number.isFinite(p.lng)) setUserLocation({lat:p.lat,lng:p.lng,accuracy:p.accuracy});
      if(rawObservationsRef.current.length>=10000){
        stopSource();setTrackingStatus("paused");setGpsError("Observation limit reached. Review the boundary.");return;
      }
      if(Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lng)&&Math.abs(p.lng)<=180&&
        Number.isFinite(p.accuracy)&&p.accuracy>0&&Number.isFinite(p.timestamp)&&p.timestamp>0){
        rawObservationsRef.current.push(p);
      }
      const quality=assessFix(p,lastFixRef.current,accuracyLimit);
      if(quality!=="accept") {
        setGpsStatus(quality==="poor"?"Low accuracy":quality==="jump"?"GPS jump rejected":"Waiting for movement");
        setGpsError(quality==="poor"?"GPS accuracy is too low. Wait outdoors for a better signal.":quality==="jump"?"Unexpected GPS jump rejected. Wait for a stable fix.":null);
        return;
      }
      if(observationsRef.current.length>=10000){stopSource();setTrackingStatus("paused");setGpsError("Point limit reached. Review the boundary.");return;}
      observationsRef.current.push(p);
      lastFixRef.current=p;
      setGpsError(null);setGpsStatus(p.accuracy<=10?"High accuracy":"Moderate accuracy");
      if(observationsRef.current.length===1) setCoordinates({lat:p.lat,lng:p.lng});
      const updated=observationsRef.current.map(f=>[f.lat,f.lng] as Point);
      setLiveTrackPoints(updated);
      setDistanceWalkedMeters(calculatePerimeter(updated,false).meters);
      if(updated.length>=3){const a=calculateGeodesicArea(updated);setAreaAcres(a.acres);setAreaHectares(a.hectares);setPerimeterMeters(calculatePerimeter(updated,true).meters);}
    },(message,fatal)=>{
      if(!sourceRef.current.active)return;
      setGpsError(message);setGpsStatus("GPS signal lost");
      if(fatal){stopSource();setTrackingStatus("paused");}
    });
  };
  const handleStartRecording=()=>{
    stopSource();lastFixRef.current=null;observationsRef.current=[];rawObservationsRef.current=[];
    elapsedMsRef.current=0;
    setLiveTrackPoints([]);setElapsed(0);setDistanceWalkedMeters(0);
    setTrackingStatus("recording");startSource();
  };
  const handlePauseRecording=()=>{stopSource();setTrackingStatus("paused");};
  const handleResumeRecording=()=>{setTrackingStatus("recording");startSource();};
  const handleUndo=()=>{
    stopSource();setTrackingStatus("paused");
    observationsRef.current.pop();lastFixRef.current=observationsRef.current.at(-1)??null;
    const pts=observationsRef.current.map(p=>[p.lat,p.lng] as Point);
    setLiveTrackPoints(pts);setDistanceWalkedMeters(calculatePerimeter(pts,false).meters);
    const a=calculateGeodesicArea(pts);setAreaAcres(a.acres);setAreaHectares(a.hectares);setPerimeterMeters(calculatePerimeter(pts,true).meters);
  };


  const handleFinishRecording=async()=>{
    stopSource();
    setTrackingStatus("paused");
    const problem=validateBoundary(liveTrackPoints);
    if(problem){setGpsError(problem);return;}
    if(!window.confirm("Close this boundary for review? You can still adjust its points before saving.")) return;
    setTrackingStatus("completed");setGpsError(null);setOriginalFixes([...rawObservationsRef.current]);
    const area=calculateGeodesicArea(liveTrackPoints);
    const centroid=calculateCentroid(liveTrackPoints);
    setAreaAcres(area.acres);setAreaHectares(area.hectares);
    setPerimeterMeters(calculatePerimeter(liveTrackPoints,true).meters);
    setCoordinates(centroid);setGeoJSONBoundary(toGeoJSONPolygon(liveTrackPoints));
    const request=++addressRequestRef.current;
    const address=await reverseGeocodeAddress(centroid.lat,centroid.lng);
    if(request===addressRequestRef.current){
      setLocationAddress(address);updateLocation(centroid.lat,centroid.lng,address);
    }
  };
  const handleResetRecording=()=>{
    stopSource();lastFixRef.current=null;observationsRef.current=[];rawObservationsRef.current=[];elapsedMsRef.current=0;
    setTrackingStatus("idle");setLiveTrackPoints([]);setAreaAcres(0);setAreaHectares(0);
    setPerimeterMeters(0);setDistanceWalkedMeters(0);setElapsed(0);setGpsError(null);
    setGeoJSONBoundary(null);setGpsStatus("Waiting for GPS");setOriginalFixes([]);
    addressRequestRef.current++;setLocationAddress("");
  };
  const confirmResetRecording=()=>{
    if((observationsRef.current.length || liveTrackPoints.length) &&
      !window.confirm("Discard this recorded boundary? This cannot be undone.")) return;
    handleResetRecording();
  };

  // ----------------------------------------------------
  // MANUAL BOUNDARY PLOTTING WORKFLOW
  // ----------------------------------------------------

  const handleManualMapClick = async (coords: { lat: number; lng: number }) => {
    if (selectedMode !== "manual" || !isManualDrawingActive) return;
    addressRequestRef.current++;setLocationAddress("");

    const newPt: [number, number] = [coords.lat, coords.lng];
    const updated = [...manualPolygonPoints, newPt];
    setManualPolygonPoints(updated);

    if (updated.length >= 3) {
      const areaRes = calculateGeodesicArea(updated);
      const perimRes = calculatePerimeter(updated, true);
      const centroid = calculateCentroid(updated);
      const geoJSON = toGeoJSONPolygon(updated);

      setAreaAcres(areaRes.acres);
      setAreaHectares(areaRes.hectares);
      setPerimeterMeters(perimRes.meters);
      setCoordinates(centroid);
      setGeoJSONBoundary(geoJSON);

    } else {
      setCoordinates({ lat: coords.lat, lng: coords.lng });
    }
  };

  const handleClearManualPoints = () => {
    addressRequestRef.current++;setLocationAddress("");
    setManualPolygonPoints([]);
    setAreaAcres(0);
    setAreaHectares(0);
    setPerimeterMeters(0);
    setGeoJSONBoundary(null);
  };

  const editSurveyPoint=(index:number,axis:0|1,value:string)=>{
    const n=Number(value);
    if(!value.trim() || !Number.isFinite(n) || Math.abs(n)>(axis===0?90:180)){setGpsError("Enter a valid coordinate.");return;}
    addressRequestRef.current++;setLocationAddress("");
    const points=liveTrackPoints.map((p,i)=>i===index?([axis===0?n:p[0],axis===1?n:p[1]] as Point):p);
    setLiveTrackPoints(points);
    const area=calculateGeodesicArea(points);
    setAreaAcres(area.acres);setAreaHectares(area.hectares);
    setPerimeterMeters(calculatePerimeter(points,true).meters);
    setGeoJSONBoundary(toGeoJSONPolygon(points));setCoordinates(calculateCentroid(points));
  };

  // ----------------------------------------------------
  // SAVE FARM TO DATABASE
  // ----------------------------------------------------

  const handleSaveFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    if (!farmName.trim()) { setSaveError("Enter a farm name."); return; }

    const activeBoundary =
      selectedMode === "live-gps"
        ? liveTrackPoints.length >= 3
          ? liveTrackPoints
          : undefined
        : manualPolygonPoints.length >= 3
        ? manualPolygonPoints
        : undefined;

    if (selectedMode === "live-gps" && trackingStatus !== "completed") {
      setSaveError("Finish and lock the GPS boundary walk before saving the farm.");
      return;
    }

    if (!activeBoundary || activeBoundary.length < 3 || !geoJSONBoundary || areaAcres <= 0 || perimeterMeters <= 0) {
      setSaveError("Complete and lock a GPS walk or plot at least three polygon points before saving the farm.");
      return;
    }
    const boundaryError=validateBoundary(activeBoundary);
    if(boundaryError){setSaveError(boundaryError);return;}

    setIsSaving(true);
    setSaveError(null);
    requestKeyRef.current ??= crypto.randomUUID();
    try {
      const location=locationAddress.trim() || await reverseGeocodeAddress(coordinates.lat,coordinates.lng);
      await addFarm({
        name: farmName.trim(),
        area: areaAcres,
        areaHectares,
        perimeterMeters,
        location,
        status: "Healthy",
        soilType: soilType || undefined,
        waterSource: waterSource || undefined,
        irrigationDetails: irrigationDetails.trim() || undefined,
        coordinates,
        boundary: activeBoundary,
        geoJSONBoundary: geoJSONBoundary as { type: "Polygon"; coordinates: number[][][] },
        surveyMethod: selectedMode === "live-gps" ? "live-gps" : "manual",
        surveyObservations: selectedMode==="live-gps"?rawObservationsRef.current:undefined,
        requestKey: requestKeyRef.current,
      });
      requestKeyRef.current = null;
      router.push("/farms");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Farm survey could not be saved. Please retry.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-6xl mx-auto pb-12">
      {/* Header Bar */}
      <div className="flex items-center gap-3">
        <Link href="/farms">
          <Button variant="outline" size="sm" className="rounded-xl border-slate-300">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight dark:text-white flex items-center gap-2">
            <MapPin className="h-6 w-6 text-emerald-600" />
            Register New Farm Boundary
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Choose how you would like to map your agricultural land boundary
          </p>
        </div>
      </div>

      {/* STEP 1: METHOD SELECTION CARDS */}
      {selectedMode === "unselected" ? (
        <div className="space-y-4">
          <div className="text-center py-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Select Boundary Mapping Method
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Use a mobile device outdoors and keep this page open during the walk.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto">
            {/* Option 1: Live GPS Boundary Walk (Recommended) */}
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelectedMode("live-gps");
                  handleResetRecording();
                }
              }}
              onClick={() => {
                setSelectedMode("live-gps");
                handleResetRecording();
              }}
              className="bg-gradient-to-br from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white rounded-3xl p-6 shadow-xl cursor-pointer transition-all hover:scale-[1.02] space-y-4 relative overflow-hidden group"
            >
              <div className="flex items-center justify-between">
                <span className="bg-black/30 backdrop-blur-md text-emerald-200 text-[10px] font-black uppercase px-3 py-1 rounded-full flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-amber-300" /> Option 1 (Recommended)
                </span>
                <Footprints className="h-8 w-8 text-emerald-200 group-hover:scale-110 transition-transform" />
              </div>

              <div className="space-y-1">
                <h3 className="text-xl font-bold tracking-tight">
                  🛰️ Record Farm Boundary Using GPS
                </h3>
                <p className="text-xs text-emerald-100 leading-relaxed">
                  Walk around your farm perimeter. GPS records reliable fixes as you walk. Review the boundary and estimated area before saving.
                </p>
              </div>

              <div className="pt-2 flex items-center gap-2 text-xs font-bold text-emerald-200">
                <span>Start Field Walk →</span>
              </div>
            </div>

            {/* Option 2: Manual Boundary Drawing */}
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelectedMode("manual");
                  setIsManualDrawingActive(false);
                  handleClearManualPoints();
                }
              }}
              onClick={() => {
                setSelectedMode("manual");
                setIsManualDrawingActive(false);
                handleClearManualPoints();
              }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 text-slate-900 dark:text-slate-900 rounded-3xl p-6 shadow-md hover:shadow-lg cursor-pointer transition-all hover:scale-[1.02] space-y-4 group"
            >
              <div className="flex items-center justify-between">
                <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold uppercase px-3 py-1 rounded-full">
                  Option 2
                </span>
                <PenTool className="h-8 w-8 text-emerald-600 group-hover:scale-110 transition-transform" />
              </div>

              <div className="space-y-1">
                <h3 className="text-xl font-bold tracking-tight">
                  ✏️ Draw Boundary Manually
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Plot polygon vertices manually by tapping points on high-resolution satellite map imagery. Best for desktop or mapped landmarks.
                </p>
              </div>

              <div className="pt-2 flex items-center gap-2 text-xs font-bold text-emerald-600">
                <span>Open Manual Map →</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* STEP 2: ACTIVE WORKFLOW SCREEN */
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-slate-100 dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2 px-2">
              {selectedMode === "live-gps" ? (
                <Footprints className="h-5 w-5 text-emerald-600" />
              ) : (
                <PenTool className="h-5 w-5 text-emerald-600" />
              )}
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                {selectedMode === "live-gps"
                  ? "Option 1: Live GPS Boundary Walk"
                  : "Option 2: Manual Polygon Plotting"}
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedMode("unselected");
                handleResetRecording();
                handleClearManualPoints();
              }}
              className="text-xs font-bold rounded-xl"
            >
              Switch Method
            </Button>
          </div>

          {gpsError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center justify-between shadow-sm dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                <span>{gpsError}</span>
              </div>
              <button onClick={() => setGpsError(null)} className="text-xs font-bold underline">
                Dismiss
              </button>
            </div>
          )}
          {selectedMode==="live-gps" && <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-zinc-900" role="status">
            <p>{gpsStatus} · {gpsAccuracy===null?"Waiting for fix":`±${gpsAccuracy.toFixed(0)} m`}</p>
            {userLocation&&<p className="font-mono text-xs text-zinc-600">{userLocation.lat.toFixed(6)}, {userLocation.lng.toFixed(6)}</p>}
            {trackingStatus==="completed"&&<button type="button" className="mt-2 text-emerald-300 underline" onClick={()=>setReviewOpen(!reviewOpen)}>{reviewOpen?"Hide point editor":"Review and edit boundary points"}</button>}
            {trackingStatus==="completed"&&reviewOpen&&<div className="mt-3 max-h-64 space-y-2 overflow-y-auto">{liveTrackPoints.map((p,i)=><div key={i} className="grid grid-cols-[auto_1fr_1fr] items-center gap-2"><span>{i+1}</span>{([0,1] as const).map(axis=><input key={axis+":"+p[axis]} aria-label={`Point ${i+1} ${axis===0?"latitude":"longitude"}`} type="number" step="any" defaultValue={p[axis]} onBlur={e=>editSurveyPoint(i,axis,e.target.value)} className="min-w-0 rounded-lg border border-slate-200 bg-white p-2"/>)}</div>)}</div>}
            {trackingStatus==="completed"&&reviewOpen&&<details className="mt-2"><summary className="cursor-pointer text-emerald-300">Original GPS observations</summary>
              <div className="max-h-48 overflow-y-auto font-mono text-xs">{originalFixes.map((p,i)=><p key={i}>{i+1}. {p.lat.toFixed(6)}, {p.lng.toFixed(6)} · ±{p.accuracy.toFixed(1)} m</p>)}</div>
            </details>}
          </div>}
          {selectedMode==="live-gps" && <label className="flex flex-wrap items-center gap-3 text-sm text-slate-900">
            Maximum accepted GPS error
            <select value={accuracyLimit} disabled={trackingStatus!=="idle"} onChange={e=>setAccuracyLimit(Number(e.target.value))}
              className="rounded-lg border border-slate-700 bg-white px-3 py-2 text-slate-900">
              {[1,3,5,10,15,25].map(n=><option key={n} value={n}>{n} metre{n===1?"":"s"}</option>)}
            </select>
            <span className="basis-full text-xs text-slate-600">The 1 m setting accepts only fixes reported within 1 m. Most phones cannot reliably achieve this. Move outdoors, enable precise location, or explicitly choose a wider threshold.</span>
          </label>}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* GIS Map Canvas */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm dark:bg-slate-900 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Locate className="h-4 w-4 text-emerald-600" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {selectedMode === "live-gps"
                        ? "Live GPS Field Walk Canvas"
                        : isManualDrawingActive
                        ? "Tap Satellite Imagery to Add Vertices"
                        : "Map View-Only (Click Start Drawing below)"}
                    </h3>
                  </div>

                  {gpsAccuracy !== null && (
                    <div className="flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300">
                      <Compass className="h-3.5 w-3.5 text-emerald-600 animate-pulse" />
                      <span>GPS Accuracy: ±{gpsAccuracy.toFixed(0)}m</span>
                    </div>
                  )}
                </div>

                <div className="relative">
                  <GISMapEngine
                    center={coordinates}
                    zoom={16}
                    mapMode="satellite"
                    interactive={true}
                    isReadOnly={selectedMode === "manual" && !isManualDrawingActive}
                    liveTrackPoints={selectedMode === "live-gps" ? liveTrackPoints : []}
                    polygonPoints={selectedMode === "manual" ? manualPolygonPoints : []}
                    userLocation={userLocation}
                    onMapClick={selectedMode === "manual" ? handleManualMapClick : undefined}
                    onLocationSelect={async ({ lat, lng, label, accuracy }) => {
                      const request = ++addressRequestRef.current;
                      const address = label === "Current location" ? await reverseGeocodeAddress(lat, lng) : label;
                      if (request !== addressRequestRef.current) return;
                      setCoordinates({ lat, lng });
                      if (accuracy !== undefined) {
                        setUserLocation({ lat, lng, accuracy });
                        setGpsAccuracy(accuracy);
                      }
                      setLocationAddress(address);
                      updateLocation(lat, lng, address);
                    }}
                    height="h-[440px]"
                  />

                  {/* Option 1: Live GPS Walk Control Bar */}
                  {selectedMode === "live-gps" && (
                    <div className="relative mt-3 bg-white/95 backdrop-blur-md border border-slate-700 text-slate-900 p-3.5 rounded-2xl shadow-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-emerald-400">
                            {trackingStatus === "recording" && "🔴 Recording Perimeter Walk..."}
                            {trackingStatus === "paused" && "⏸️ Recording Paused"}
                            {trackingStatus === "stopped" && "Recording stopped · ready to review"}
                            {trackingStatus === "completed" && "✅ Boundary Recorded!"}
                            {trackingStatus === "idle" && "Ready to walk field perimeter"}
                          </span>
                          <span className="text-[10px] bg-slate-100 text-slate-900 px-2 py-0.5 rounded-full font-bold">
                            {liveTrackPoints.length} points · {distanceWalkedMeters}m walked · {Math.floor(elapsed/60)}:{String(elapsed%60).padStart(2,"0")} · {gpsStatus}
                          </span>
                        </div>
                        {areaAcres > 0 && (
                          <p className="text-xs font-black text-white mt-1">
                            Area: {areaAcres} Acres ({areaHectares} Ha) • {perimeterMeters}m Perimeter
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {trackingStatus === "idle" && (
                          <Button
                            onClick={handleStartRecording}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg flex items-center gap-1.5 px-4"
                          >
                            <Play className="h-4 w-4 fill-white" />
                            Start Recording
                          </Button>
                        )}

                        {trackingStatus === "recording" && (
                          <>
                            <Button
                              onClick={handlePauseRecording}
                              variant="secondary"
                              size="sm"
                              className="font-bold text-xs flex items-center gap-1"
                            >
                              <Pause className="h-4 w-4" /> Pause
                            </Button>
                            <Button
                              onClick={()=>{stopSource();setTrackingStatus("stopped");}}
                              className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1 shadow-lg"
                            >
                              Stop recording
                            </Button>
                          </>
                        )}

                        {(trackingStatus === "paused" || trackingStatus === "stopped") && (
                          <>
                            <Button
                              onClick={handleResumeRecording}
                              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1"
                            >
                              <Play className="h-4 w-4" /> Resume
                            </Button>
                            <Button
                              onClick={handleFinishRecording}
                              className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1 shadow-lg"
                            >
                              <CheckCircle2 className="h-4 w-4" /> Complete Boundary
                            </Button>
                          </>
                        )}

                        {(trackingStatus === "paused" || trackingStatus === "stopped" || trackingStatus === "recording") && <Button type="button" variant="outline" onClick={handleUndo} disabled={!liveTrackPoints.length}>Undo last point</Button>}
                        {trackingStatus !== "idle" && <Button type="button" variant="outline" onClick={confirmResetRecording}>Reset recording</Button>}
                      </div>
                    </div>
                  )}

                  {/* Option 2: Manual Drawing Activation Toolbar */}
                  {selectedMode === "manual" && (
                    <div className="relative mt-3 bg-white/95 backdrop-blur-md border border-slate-700 text-slate-900 p-3.5 rounded-2xl shadow-2xl flex items-center justify-between">
                      <div>
                        {!isManualDrawingActive ? (
                          <p className="text-xs font-bold text-amber-400">
                            🔒 Map in View Mode (Click Start Drawing to enable clicks)
                          </p>
                        ) : (
                          <p className="text-xs font-bold text-emerald-400">
                            ✏️ Manual Plotting Active: {manualPolygonPoints.length} Vertices
                          </p>
                        )}
                        {areaAcres > 0 && (
                          <p className="text-xs font-black text-white mt-0.5">
                            Area: {areaAcres} Acres ({areaHectares} Ha) • {perimeterMeters}m Perimeter
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {!isManualDrawingActive ? (
                          <Button
                            onClick={() => setIsManualDrawingActive(true)}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg"
                          >
                            <PenTool className="h-4 w-4 mr-1" /> Start Manual Drawing
                          </Button>
                        ) : (
                          <>
                            {manualPolygonPoints.length > 0 && (
                              <Button
                                onClick={handleClearManualPoints}
                                variant="destructive"
                                size="sm"
                                className="text-xs font-bold"
                              >
                                <Trash2 className="h-3.5 w-3.5 mr-1" /> Clear
                              </Button>
                            )}
                            <Button
                              onClick={() => setIsManualDrawingActive(false)}
                              variant="outline"
                              size="sm"
                              className="text-xs font-bold border-slate-600 text-slate-900 hover:bg-slate-800"
                            >
                              Lock Drawing
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Farm Form Metadata Panel */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm dark:bg-slate-900 dark:border-slate-800 space-y-5">
              <div className="border-b border-slate-100 pb-3 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Farm Metadata
                </h3>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  Boundary
                </span>
              </div>

              {/* Area Card */}
              <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200/70 dark:from-slate-800 dark:to-slate-800/80 dark:border-slate-700 p-4 rounded-xl space-y-2">
                <span className="text-[10px] font-extrabold uppercase text-emerald-700 dark:text-emerald-400 tracking-wider flex items-center gap-1">
                  <Ruler className="h-3.5 w-3.5" /> Calculated Farm Area
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-slate-900 dark:text-white">
                    {areaAcres || "0.0"}
                  </span>
                  <span className="text-sm font-bold text-slate-600 dark:text-slate-300">Acres</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 font-semibold pt-1 border-t border-emerald-200/50 dark:border-slate-700">
                  <span>{areaHectares} Hectares</span>
                  <span>•</span>
                  <span>{perimeterMeters}m Perimeter</span>
                </div>
              </div>

              <form onSubmit={handleSaveFarm} className="space-y-4 text-xs font-semibold">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">
                    Farm Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sunrise Organic Plantation"
                    value={farmName}
                    onChange={(e) => setFarmName(e.target.value)}
                    className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 mb-1">
                    Farm location
                  </label>
                  <input
                    type="text"
                    value={locationAddress}
                    onChange={(e) => {
                      addressRequestRef.current++;
                      setLocationAddress(e.target.value);
                    }}
                    placeholder="Auto-filled from boundary centroid"
                    className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-900 text-[11px]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 mb-1">
                      Area (Acres)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={areaAcres}
                      readOnly
                      className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 dark:text-slate-300 mb-1">
                      Soil Type
                    </label>
                    <select
                      value={soilType}
                      onChange={(e) => setSoilType(e.target.value)}
                      className="w-full h-10 px-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-900"
                    >
                      <option value="">Not recorded</option>
                      <option value="Loamy Soil">Loamy Soil</option>
                      <option value="Black Cotton Soil">Black Cotton Soil</option>
                      <option value="Red Soil">Red Soil</option>
                      <option value="Clay Soil">Clay Soil</option>
                      <option value="Sandy Soil">Sandy Soil</option>
                    </select>
                  </div>
                </div>

                <WaterSources value={waterSource} onChange={setWaterSource} />
                <label className="block space-y-1 text-slate-900">
                  Irrigation information
                  <textarea value={irrigationDetails} maxLength={1000} onChange={(e) => setIrrigationDetails(e.target.value)}
                    placeholder="e.g. Drip irrigation every three days"
                    className="w-full rounded-xl border border-slate-700 bg-white p-3 text-sm text-slate-900 focus:ring-2 focus:ring-emerald-500" />
                </label>

                {saveError && <p role="alert" className="text-sm font-semibold text-rose-600">{saveError}</p>}
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="w-full py-6 text-base font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/20 rounded-xl mt-2"
                >
                  <Save className="h-5 w-5 mr-2" />
                  {isSaving ? "Saving field…" : "Save Field"}
                </Button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
