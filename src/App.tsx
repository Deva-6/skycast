// @ts-nocheck

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sun, 
  MapPin, 
  Compass, 
  Wind, 
  Droplets, 
  Cloud, 
  Gauge, 
  Thermometer, 
  Clock, 
  Sunset, 
  Sunrise, 
  Eye, 
  Sparkles, 
  CloudRain, 
  Info, 
  ChevronRight, 
  RefreshCw,
  Search,
  CheckCircle,
  HelpCircle,
  ArrowUp,
  Activity,
  Brain,
  Sliders,
  Database,
  TrendingUp,
  SlidersHorizontal,
  GitBranch,
  Cpu,
  Binary,
  AreaChart as AreaChartIcon,
  HelpCircle as HelpCircleIcon
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LineChart, Line, BarChart, Bar } from 'recharts';
import { WeatherData, HistoricalRecord, MLHyperparameters, MLTrainResult, MLModelType } from './types';
import { fetchWeatherData, reverseGeocode, searchLocations } from './utils/weatherService';
import { getWeatherCondition } from './utils/weatherCodes';
import { generateClimateDataset, trainMLModel } from './utils/mlEngine';
import CitySelector from './components/CitySelector';

// Default starter city: New York
const DEFAULT_LOC = {
  name: 'New York',
  latitude: 40.7128,
  longitude: -74.0060,
  country: 'United States'
};

const FEATURE_INFO = [
  { id: 'prevTemperature', name: 'Yesterday Temp (Lag-1)', desc: 'Autoregressive baseline' },
  { id: 'humidity', name: 'Relative Humidity (%)', desc: 'Aerosol moisture density' },
  { id: 'pressure', name: 'Atmospheric Pressure (hPa)', desc: 'Barometric frontal indicator' },
  { id: 'windSpeed', name: 'Wind Velocity (km/h)', desc: 'Kinetic heat dissipation' },
  { id: 'precipitation', name: 'Precipitation Sum (mm)', desc: 'Thermal cooling feedback' },
  { id: 'cloudCover', name: 'Overhead Cloud Cover (%)', desc: 'Solar irradiance block' },
  { id: 'seasonalSine', name: 'Seasonal Cycle (Sine)', desc: 'Cyclical annual orbital force' },
  { id: 'seasonalCosine', name: 'Seasonal Cycle (Cosine)', desc: 'Phase offset calendar wave' },
];

export default function App() {
  const [selectedCity, setSelectedCity] = useState(DEFAULT_LOC);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unit, setUnit] = useState<'C' | 'F'>('C');
  const [activeTab, setActiveTab] = useState<'forecast' | 'lab'>('forecast');

  // GPS geolocation tracker
  const [geoStatus, setGeoStatus] = useState<'idle' | 'locating' | 'success' | 'error'>('idle');
  const [geoError, setGeoError] = useState<string | null>(null);

  // Machine Learning states
  const [historicalData, setHistoricalData] = useState<HistoricalRecord[]>([]);
  const [hyperparams, setHyperparams] = useState<MLHyperparameters>({
    modelType: 'linear',
    learningRate: 0.1,
    epochs: 300,
    trainRatio: 0.8,
    selectedFeatures: ['prevTemperature', 'humidity', 'pressure', 'seasonalSine'],
    lambda: 1.0,
    polyDegree: 1,
    kNeighbors: 3
  });
  const [mlResult, setMlResult] = useState<MLTrainResult | null>(null);
  const [isTraining, setIsTraining] = useState(false);

  // Trigger GPS coordinate collection
  const handleTriggerGeolocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('error');
      setGeoError('GPS coords not supported by your browser.');
      return;
    }

    setGeoStatus('locating');
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const resolved = await reverseGeocode(latitude, longitude);
          setSelectedCity({
            name: resolved.name,
            latitude,
            longitude,
            country: resolved.country || 'Current Coords'
          });
          setGeoStatus('success');
        } catch (err: any) {
          console.error(err);
          setSelectedCity({
            name: 'My GPS Location',
            latitude,
            longitude,
            country: 'Unknown country'
          });
          setGeoStatus('success');
        }
      },
      (err) => {
        console.warn('Geolocation blocked:', err);
        setGeoStatus('error');
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Permission denied / iframe sandbox active.');
        } else {
          setGeoError('Failed to capture accurate GPS coordinates.');
        }
      },
      { timeout: 7000 }
    );
  };

  // Perform dynamic weather lookup every time the selectedCity updates
  const loadWeather = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchWeatherData(
        selectedCity.latitude,
        selectedCity.longitude,
        selectedCity.name,
        selectedCity.country
      );
      setWeather(data);
    } catch (err: any) {
      console.error('Failed to load weather:', err);
      setError('Could not access real-time Open-Meteo details for this city. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWeather();
  }, [selectedCity]);

  // Try auto detecting on mount
  useEffect(() => {
    handleTriggerGeolocation();
  }, []);

  // Sync historical dataset & auto-retrain model when weather changes or hyperparams tweak
  useEffect(() => {
    if (weather) {
      const dataset = generateClimateDataset(
        selectedCity.latitude,
        selectedCity.longitude,
        selectedCity.latitude > 40 ? 120 : 50,
        Math.abs(selectedCity.longitude) < 80 ? 40 : 200,
        weather.current.temperature
      );
      setHistoricalData(dataset);

      setIsTraining(true);
      const timer = setTimeout(() => {
        const result = trainMLModel(dataset, hyperparams);
        setMlResult(result);
        setIsTraining(false);
      }, 200);

      return () => clearTimeout(timer);
    }
  }, [weather, hyperparams]);

  // Scroll active hour into view
  useEffect(() => {
    if (weather && activeTab === 'forecast') {
      const timer = setTimeout(() => {
        const activeCard = document.getElementById('hourly-card-now');
        if (activeCard) {
          activeCard.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
            inline: 'center'
          });
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [weather, activeTab]);

  // Utility to convert temperatures
  const formatTemp = (tempC: number) => {
    if (unit === 'F') {
      return Math.round((tempC * 9/5) + 32) + '°';
    }
    return Math.round(tempC) + '°';
  };

  const getWindCardinal = (deg: number) => {
    const sectors = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const idx = Math.round(((deg % 360) / 45)) % 8;
    return sectors[idx];
  };

  const getDewPoint = (tempC: number, rh: number) => {
    const td = tempC - ((100 - rh) / 5);
    return formatTemp(td);
  };

  const getSunSvgPosition = (sunriseISO?: string, sunsetISO?: string, currentRawTime?: string) => {
    if (!sunriseISO || !sunsetISO) return null;
    
    const rise = new Date(sunriseISO);
    const set = new Date(sunsetISO);
    const now = currentRawTime ? new Date(currentRawTime) : new Date();

    const riseTime = rise.getTime();
    const setTime = set.getTime();
    const nowTime = now.getTime();

    const dayLength = setTime - riseTime;
    const progress = nowTime - riseTime;

    if (progress < 0 || progress > dayLength) return null;

    const t = progress / dayLength; 
    const theta = Math.PI - (t * Math.PI); 

    const cx = 50 + 40 * Math.cos(theta);
    const cy = 35 - 22 * Math.sin(theta);

    return { cx, cy, percent: Math.round(t * 100) };
  };

  const getWeeklyTempSpan = () => {
    if (!weather || weather.daily.length === 0) return { min: 0, max: 40 };
    const maxs = weather.daily.map(d => d.tempMax);
    const mins = weather.daily.map(d => d.tempMin);
    return {
      min: Math.min(...mins),
      max: Math.max(...maxs)
    };
  };

  const weeklySpan = getWeeklyTempSpan();

  const handleToggleFeature = (featId: string) => {
    setHyperparams(prev => {
      const exists = prev.selectedFeatures.includes(featId);
      let nextFeatures = [...prev.selectedFeatures];
      if (exists) {
        if (nextFeatures.length <= 1) return prev; // Keep at least one feature
        nextFeatures = nextFeatures.filter(id => id !== featId);
      } else {
        nextFeatures.push(featId);
      }
      return { ...prev, selectedFeatures: nextFeatures };
    });
  };

  // Performance explanation text generators based on R-Squared
  const getModelFitDiagnosis = (trainR2: number, testR2: number) => {
    if (trainR2 - testR2 > 0.18) {
      return {
        label: 'Overfitting Detected (High Variance)',
        style: 'text-amber-400 bg-amber-950/30 border border-amber-900/30',
        desc: 'The model memorized noise on training days but fails to generalize. Try adding L2 Ridge Regularization (λ), reducing Polynomial Degree, or dropping high-variance features.'
      };
    }
    if (trainR2 < 0.35 && testR2 < 0.35) {
      return {
        label: 'Underfitting Detected (High Bias)',
        style: 'text-rose-400 bg-rose-950/30 border border-rose-900/40',
        desc: 'The chosen model parameters are too basic to represent the local thermodynamic trends. Add the "Yesterday Temp" autoregressive feature, raise training epochs, or try a Polynomial setup.'
      };
    }
    return {
      label: 'Optimal Fit (Robust Generalization)',
      style: 'text-emerald-400 bg-emerald-950/30 border border-emerald-900/30',
      desc: 'The model has learned physical climate regression coefficients that map cleanly to unseen testing logs.'
    };
  };

  // Prepare full series for Recharts plotting
  const getRechartsPlotData = () => {
    if (!mlResult) return [];
    // Combine train and test predictions with dates
    const data: any[] = [];
    
    // Sort chronology
    const sorted = [...historicalData].sort((a,b) => a.date.localeCompare(b.date));
    const splitIndex = Math.round(sorted.length * hyperparams.trainRatio);

    sorted.forEach((record, index) => {
      const isTrain = index < splitIndex;
      const predictionRow = isTrain 
        ? mlResult.trainPredictions.find(p => p.date === record.date)
        : mlResult.testPredictions.find(p => p.date === record.date);

      data.push({
        date: record.date,
        formattedDate: new Date(record.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        'Actual Temp': record.temperature,
        'Predicted Temp': predictionRow ? predictionRow.predicted : null,
        type: isTrain ? 'Training' : 'Testing Key'
      });
    });

    return data;
  };

  const plotData = getRechartsPlotData();
  const trainSplitLabelIndex = Math.round(historicalData.length * hyperparams.trainRatio) - 1;
  const trainSplitDate = historicalData[trainSplitLabelIndex]?.date;

  return (
    <div className="bg-black text-zinc-100 flex flex-col min-h-screen font-sans antialiased overflow-x-hidden p-3 sm:p-5 md:p-8 selection:bg-zinc-800 selection:text-white" id="main-frame-root">
      
      {/* Header section styled elegantly like a premium Google Pixel/iOS layout */}
      <header className="max-w-6xl mx-auto w-full flex flex-col md:flex-row md:items-center justify-between mb-8 pb-5 border-b border-zinc-900/60 gap-4" id="google-weather-header">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-white text-lg">
            <Brain className="w-5 h-5 text-zinc-300" />
          </div>
          <div>
            <h1 className="text-md sm:text-lg font-medium tracking-tight font-display text-white flex items-center gap-2">
              SkyCast <span className="text-[10px] bg-zinc-900 text-zinc-400 border border-zinc-805 px-2 py-0.5 rounded-full font-mono uppercase font-semibold">ML Engine</span>
            </h1>
            <p className="text-[10px] text-zinc-500 font-mono">Statistical Weather Lab & Linear Estimators (Client-Side)</p>
          </div>
        </div>

        {/* Tab Selection & Unit Pill Controls */}
        <div className="flex items-center justify-between sm:justify-start gap-4">
          
          {/* Main workspace Tabs switcher */}
          <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-900 p-1 rounded-xl" id="workspace-tabs">
            <button
              onClick={() => setActiveTab('forecast')}
              className={`px-3.5 py-1.5 text-xs rounded-lg transition-all font-medium cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'forecast' 
                  ? 'bg-zinc-900 text-white shadow' 
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Live Forecast
            </button>
            <button
              onClick={() => setActiveTab('lab')}
              className={`px-3.5 py-1.5 text-xs rounded-lg transition-all font-medium cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'lab' 
                  ? 'bg-zinc-900 text-white shadow' 
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Binary className="w-3.5 h-3.5" />
              ML Prediction Lab
            </button>
          </div>

          <div className="w-[1px] h-6 bg-zinc-850 hidden sm:block" />

          {/* Dynamic Fahrenheit/Celsius switch pill */}
          <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-900 p-1 rounded-xl" id="temp-unit-toggle">
            <button
              type="button"
              onClick={() => setUnit('C')}
              className={`px-2.5 py-1 text-xs rounded-lg transition-all font-semibold cursor-pointer ${
                unit === 'C' ? 'bg-zinc-900 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              °C
            </button>
            <button
              type="button"
              onClick={() => setUnit('F')}
              className={`px-2.5 py-1 text-xs rounded-lg transition-all font-semibold cursor-pointer ${
                unit === 'F' ? 'bg-zinc-900 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              °F
            </button>
          </div>
        </div>
      </header>

      {/* Main widget core space */}
      <main className="max-w-6xl mx-auto w-full flex-1 flex flex-col gap-6" id="weather-dashboard-scaffold">
        
        {/* City Input Search with high-fidelity autocomplete dropdown */}
        <CitySelector
          onSelectCity={(city) => setSelectedCity(city)}
          geoStatus={geoStatus}
          geoError={geoError}
          onTriggerGeo={handleTriggerGeolocation}
          selectedCityName={selectedCity.name}
        />

        {/* Global Loading Skeletal State */}
        {loading && (
          <div className="space-y-6 animate-pulse" id="loading-fallback">
            <div className="w-full h-56 bg-zinc-950 border border-zinc-900 rounded-3xl" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="h-44 bg-zinc-950 border border-zinc-900 rounded-3xl" />
              <div className="h-44 bg-zinc-950 border border-zinc-900 rounded-3xl" />
            </div>
          </div>
        )}

        {/* Global Error Handler callout */}
        {error && !loading && (
          <div className="bg-zinc-950 border border-red-950/60 p-6 rounded-3xl text-center max-w-md mx-auto" id="error-screen">
            <div className="w-12 h-12 bg-red-950/40 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-900/30">
              <span className="text-red-400 font-bold font-mono text-lg">!</span>
            </div>
            <h3 className="font-display font-semibold text-white mb-2">Meteorological Terminal Offline</h3>
            <p className="text-xs text-zinc-400 leading-relaxed mb-4">{error}</p>
            <button
              onClick={loadWeather}
              className="text-xs bg-white text-black font-semibold px-4 py-2 rounded-xl hover:bg-zinc-200 transition-all cursor-pointer flex items-center gap-1.5 mx-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reconnect Station
            </button>
          </div>
        )}

        {/* Workspace Display */}
        {!loading && weather && (
          <AnimatePresence mode="wait">
            
            {/* WORKSPACE A: LIVE REPORT FORECAST (Sleek Black Google-Weather aesthetic) */}
            {activeTab === 'forecast' && (
              <motion.div
                key="forecast-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6"
                id="active-weather-stage"
              >
                
                {/* LEFT COLUMN: HERO, HOURLY & WEEKLY */}
                <div className="lg:col-span-7 flex flex-col gap-6">
                  
                  {/* Current Hero Card */}
                  <div className="bg-zinc-950/80 border border-zinc-900 rounded-3xl p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden" id="hero-weather-cell">
                    <div className="absolute top-0 right-0 w-44 h-44 bg-zinc-800/20 blur-3xl rounded-full pointer-events-none" />
                    
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-zinc-400 text-xs font-mono tracking-wide">
                        <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                        <span>{weather.cityName}{weather.countryName ? `, ${weather.countryName}` : ''}</span>
                      </div>

                      <h2 className="text-4xl md:text-5xl font-display font-medium text-white tracking-tight">
                        {weather.cityName}
                      </h2>

                      <p className="text-xs text-zinc-400 font-mono">
                        {new Date(weather.current.time).toLocaleDateString('en-US', {
                          weekday: 'long',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                      
                      {/* Temperature Ribbon */}
                      <div className="flex items-center gap-3.5 pt-2 text-sm text-zinc-300">
                        <span className="flex items-center gap-1 text-zinc-400">
                          High <strong className="text-white font-medium">{formatTemp(weather.daily[0].tempMax)}</strong>
                        </span>
                        <div className="w-[1px] h-3 bg-zinc-850" />
                        <span className="flex items-center gap-1 text-zinc-400">
                          Low <strong className="text-white font-medium">{formatTemp(weather.daily[0].tempMin)}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-5 shrink-0">
                      <div className="text-right">
                        <div className="text-6xl md:text-7xl font-sans font-light text-white tracking-tighter">
                          {formatTemp(weather.current.temperature)}
                        </div>
                        <div className="text-xs text-zinc-400 font-mono tracking-wide uppercase mt-1">
                          Feels like {formatTemp(weather.current.apparentTemperature)}
                        </div>
                      </div>
                      
                      {(() => {
                        const condition = getWeatherCondition(weather.current.weatherCode, weather.current.isDay);
                        const IconComp = condition.icon;
                        return (
                          <div className="flex flex-col items-center justify-center p-3 bg-zinc-900/60 border border-zinc-850 rounded-2xl">
                            <IconComp className={`w-14 h-14 ${condition.color}`} />
                            <span className="text-[11px] text-zinc-300 text-center font-medium mt-1 truncate max-w-[90px]">{condition.label}</span>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Hourly Slider */}
                  <div className="bg-zinc-950/80 border border-zinc-900 rounded-3xl p-5" id="hourly-forecast-scroller">
                    <div className="flex items-center justify-between mb-4 border-b border-zinc-900 pb-2">
                      <h3 className="text-xs uppercase font-mono tracking-widest text-zinc-400 font-bold flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-zinc-500" />
                        24-Hour Timeline (Past & Future)
                      </h3>
                      <span className="text-[10px] text-zinc-500 font-mono">swipe horizontally</span>
                    </div>

                    <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none" id="hourly-cards-container">
                      {weather.hourly.map((hour) => {
                        const dateObj = new Date(hour.time);
                        const isNow = hour.time === weather.current.time;
                        const hourString = isNow ? 'Now' : dateObj.toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          hour12: true
                        });
                        
                        const condition = getWeatherCondition(hour.weatherCode, weather.current.isDay);
                        const HourIcon = condition.icon;

                        return (
                          <div
                            key={hour.time}
                            id={isNow ? 'hourly-card-now' : undefined}
                            className={`flex-1 min-w-[70px] max-w-[90px] p-3 rounded-2xl flex flex-col items-center text-center border transition-all ${
                              isNow 
                                ? 'bg-white text-black border-white shadow-lg' 
                                : 'bg-zinc-900/40 border-zinc-850 text-zinc-300 hover:border-zinc-850'
                            }`}
                          >
                            <span className={`text-[11px] font-mono font-medium truncate w-full ${isNow ? 'text-black font-semibold' : 'text-zinc-500'}`}>
                              {hourString}
                            </span>
                            
                            <div className="my-2.5">
                              <HourIcon className={`w-5.5 h-5.5 ${isNow ? 'text-black' : condition.color}`} />
                            </div>

                            <span className="text-sm font-semibold tracking-tight">
                              {formatTemp(hour.temp)}
                            </span>

                            {hour.pop > 0 ? (
                              <span className={`text-[9px] font-mono mt-1 font-bold ${isNow ? 'text-blue-900' : 'text-blue-400'}`}>
                                {hour.pop}%
                              </span>
                            ) : (
                              <span className="text-[9px] font-mono mt-1 opacity-0">-</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 7-Day Forecast */}
                  <div className="bg-zinc-950/80 border border-zinc-900 rounded-3xl p-5" id="weekly-forecast-table">
                    <h3 className="text-xs uppercase font-mono tracking-widest text-zinc-400 font-bold flex items-center gap-2 mb-4 border-b border-zinc-900 pb-2">
                      <Sun className="w-3.5 h-3.5 text-zinc-500" />
                      7-Day Forecast Grid
                    </h3>

                    <div className="divide-y divide-zinc-900" id="weekly-rows-container">
                      {weather.daily.map((day, idx) => {
                        const dateObj = new Date(day.date + 'T00:00:00');
                        const weekdayStr = idx === 0 ? 'Today' : dateObj.toLocaleDateString('en', { weekday: 'short' });
                        const dateNumStr = dateObj.toLocaleDateString('en', { day: 'numeric', month: 'numeric' });
                        const condition = getWeatherCondition(day.weatherCode, true);
                        const DayIcon = condition.icon;

                        const globalRange = weeklySpan.max - weeklySpan.min;
                        const relativeMin = ((day.tempMin - weeklySpan.min) / (globalRange || 1)) * 100;
                        const relativeMax = ((day.tempMax - weeklySpan.min) / (globalRange || 1)) * 100;

                        return (
                          <div
                            key={day.date}
                            className="py-3.5 flex items-center justify-between gap-3 text-xs"
                            id={`weekly-day-row-${day.date}`}
                          >
                            <div className="w-20 shrink-0">
                              <span className="font-semibold text-white block">{weekdayStr}</span>
                              <span className="text-[10px] text-zinc-500 font-mono uppercase">{dateNumStr}</span>
                            </div>

                            <div className="flex items-center gap-2 flex-1 max-w-[130px] sm:max-w-none">
                              <DayIcon className={`w-4.5 h-4.5 shrink-0 ${condition.color}`} />
                              <span className="text-[11px] text-zinc-450 truncate hidden sm:inline" title={condition.label}>
                                {condition.label}
                              </span>
                              {day.popMax > 0 && (
                                <span className="text-[9px] bg-blue-950/40 text-blue-400 font-bold px-1.5 py-0.5 rounded-sm font-mono shrink-0 ml-1">
                                  {day.popMax}%
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2.5 text-right font-mono" id="temp-span-ribbon">
                              <span className="w-8 text-zinc-400 text-[11px] text-right">{formatTemp(day.tempMin)}</span>
                              
                              <div className="hidden xs:block w-20 sm:w-28 h-1 px-1 bg-zinc-900 rounded-full relative overflow-hidden">
                                <div 
                                  className="absolute h-full rounded-full bg-gradient-to-r from-blue-400 to-amber-400 opacity-60"
                                  style={{
                                    left: `${relativeMin}%`,
                                    width: `${relativeMax - relativeMin}%`
                                  }}
                                />
                              </div>

                              <span className="w-8 text-white font-medium text-[11px] text-left">{formatTemp(day.tempMax)}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                </div>

                {/* RIGHT COLUMN: METRIC BENTO GRIDS */}
                <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* Wind Widget */}
                  <div className="bg-zinc-950/80 border border-zinc-900 rounded-3xl p-4.5 flex flex-col justify-between" id="metric-bento-wind">
                    <div className="flex items-center justify-between text-zinc-400 text-xs font-mono">
                      <span className="flex items-center gap-1.5">
                        <Wind className="w-3.5 h-3.5 text-zinc-500" />
                        Wind Speed
                      </span>
                      <span className="text-[10px] text-zinc-550">Live</span>
                    </div>

                    <div className="my-3.5 flex items-center justify-center gap-4">
                      <div className="relative w-14 h-14 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0">
                        <div 
                          className="absolute w-1 h-7 bg-gradient-to-t from-transparent to-white rounded-full origin-center"
                          style={{ transform: `rotate(${weather.current.windDirection}deg)` }}
                        />
                        <span className="text-[9px] font-bold font-mono text-zinc-500 absolute top-0.5">N</span>
                        <span className="text-[9px] font-bold font-mono text-zinc-500 absolute bottom-0.5">S</span>
                      </div>

                      <div>
                        <div className="text-2xl font-serif text-white leading-none">
                          {weather.current.windSpeed} <span className="text-xs font-mono text-zinc-455">km/h</span>
                        </div>
                        <div className="text-[11px] text-zinc-450 uppercase mt-1.5 font-mono">
                          {weather.current.windDirection}° {getWindCardinal(weather.current.windDirection)}
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] text-zinc-500 font-sans border-t border-zinc-900/60 pt-2 leading-snug">
                      Max daily forecast: <strong className="text-zinc-350 font-medium">{weather.daily[0].windSpeedMax} km/h</strong>.
                    </div>
                  </div>

                  {/* Humidity Widget */}
                  <div className="bg-zinc-950/80 border border-zinc-900 rounded-3xl p-4.5 flex flex-col justify-between" id="metric-bento-humidity">
                    <div className="flex items-center justify-between text-zinc-400 text-xs font-mono">
                      <span className="flex items-center gap-1.5">
                        <Droplets className="w-3.5 h-3.5 text-zinc-500" />
                        Humidity %
                      </span>
                      <span className="text-[10px] text-zinc-550">Saturated</span>
                    </div>

                    <div className="my-3.5">
                      <div className="text-4xl font-sans font-light text-white leading-tight">
                        {weather.current.humidity}%
                      </div>
                      
                      <span className={`inline-block text-[9px] font-mono px-2 py-0.5 rounded-md mt-1.5 border uppercase font-bold ${
                        weather.current.humidity < 40 
                          ? 'bg-orange-950/40 text-orange-400 border-orange-900/30' 
                          : weather.current.humidity > 70 
                          ? 'bg-blue-950/40 text-blue-400 border-blue-900/30' 
                          : 'bg-green-950/40 text-green-400 border-green-900/30'
                      }`}>
                        {weather.current.humidity < 40 ? 'Dry Air' : weather.current.humidity > 70 ? 'Moisture Loaded' : 'Optimal/Pleasant'}
                      </span>
                    </div>

                    <div className="text-[11px] text-zinc-500 font-sans border-t border-zinc-900/60 pt-2 font-mono">
                      Dew point estimate: <span className="text-zinc-300 font-semibold">{getDewPoint(weather.current.temperature, weather.current.humidity)}</span>
                    </div>
                  </div>

                  {/* Sun trail Timeline curves */}
                  <div className="bg-zinc-950/80 border border-zinc-900 rounded-3xl p-4.5 flex flex-col justify-between sm:col-span-2" id="metric-bento-solar">
                    <div className="flex items-center justify-between text-zinc-400 text-xs font-mono mb-2">
                      <span className="flex items-center gap-1.5">
                        <Sunrise className="w-3.5 h-3.5 text-zinc-500" />
                        Daytime Solar Arc
                      </span>
                      <span className="text-[10px] text-zinc-550">Solar Orbit</span>
                    </div>

                    {(() => {
                      const sunProgress = getSunSvgPosition(
                        weather.daily[0].sunrise,
                        weather.daily[0].sunset,
                        weather.current.time
                      );

                      const printTime = (iso?: string) => {
                        if (!iso) return '-';
                        return new Date(iso).toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          minute: '2-digit',
                          hour12: true
                        });
                      };

                      return (
                        <div className="flex flex-col gap-2">
                          <div className="relative pt-1">
                            <svg viewBox="0 0 100 40" className="w-full h-14 overflow-visible" id="sun-curve-svg">
                              <line x1="0" y1="36" x2="100" y2="36" stroke="#222" strokeWidth="1" strokeDasharray="3" />
                              <path d="M 10,36 A 40,24 0 0,1 90,36" fill="none" stroke="#27272a" strokeWidth="1.5" />
                              
                              {sunProgress ? (
                                <>
                                  <path d={`M 10,36 A 40,24 0 0,1 ${sunProgress.cx},${sunProgress.cy}`} fill="none" stroke="#f59e0b" strokeWidth="1.5" strokeOpacity="0.8" />
                                  <circle cx={sunProgress.cx} cy={sunProgress.cy} r="3.5" fill="#f59e0b" className="animate-pulse" />
                                </>
                              ) : null}
                            </svg>

                            {sunProgress ? (
                              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center text-[10px] font-mono text-zinc-400">
                                Position: {sunProgress.percent}% of daylight
                              </div>
                            ) : (
                              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center text-[10px] font-mono text-zinc-550">
                                Sun below horizon (Twilight/Night)
                              </div>
                            )}
                          </div>

                          <div className="flex justify-between items-center text-[11px] border-t border-zinc-900/60 pt-2 font-mono">
                            <div className="flex items-center gap-1.5">
                              <Sunrise className="w-3.5 h-3.5 text-amber-500" />
                              <div className="text-left">
                                <span className="text-zinc-550 block text-[9px] leading-none">SUNRISE</span>
                                <span className="text-zinc-350">{printTime(weather.daily[0].sunrise)}</span>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-1.5">
                              <Sunset className="w-3.5 h-3.5 text-orange-500" />
                              <div className="text-right">
                                <span className="text-zinc-550 block text-[9px] leading-none">SUNSET</span>
                                <span className="text-zinc-350">{printTime(weather.daily[0].sunset)}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* UV Index scale */}
                  <div className="bg-zinc-950/80 border border-zinc-900 rounded-3xl p-4.5 flex flex-col justify-between" id="metric-bento-uvi">
                    <div className="flex items-center justify-between text-zinc-400 text-xs font-mono">
                      <span className="flex items-center gap-1.5">
                        <Sun className="w-3.5 h-3.5 text-zinc-500" />
                        UV Index
                      </span>
                      <span className="text-[10px] text-zinc-550">Solar Index</span>
                    </div>

                    {(() => {
                      const uvi = weather.daily[0].uvIndexMax;
                      let uviCategory = 'Low';
                      let uviStyles = 'bg-green-950/40 text-green-400 border-green-900/30';
                      let uviAdv = 'Low exposure hazard level.';
                      let percentVal = (uvi / 11) * 100;
                      if (percentVal > 100) percentVal = 100;

                      if (uvi >= 3 && uvi < 6) {
                        uviCategory = 'Moderate';
                        uviStyles = 'bg-yellow-950/40 text-yellow-400 border-yellow-900/30';
                        uviAdv = 'Moderate exposure risk. Wear sunblock.';
                      } else if (uvi >= 6 && uvi < 8) {
                        uviCategory = 'High';
                        uviStyles = 'bg-orange-950/40 text-orange-400 border-orange-900/30';
                        uviAdv = 'High exposure risk. Wear sunglasses or hat.';
                      } else if (uvi >= 8) {
                        uviCategory = 'Extreme';
                        uviStyles = 'bg-red-950/40 text-red-400 border-red-900/30';
                        uviAdv = 'Extreme risk. Avoid midday rays entirely.';
                      }

                      return (
                        <>
                          <div className="my-2.5 flex flex-col gap-2">
                            <div className="flex items-baseline gap-2">
                              <span className="text-4xl font-sans font-light text-white">{uvi}</span>
                              <span className={`text-[9px] border px-2 py-0.5 rounded-md font-mono uppercase font-bold ${uviStyles}`}>
                                {uviCategory}
                              </span>
                            </div>

                            <div className="w-full h-1 bg-zinc-900/80 rounded-full relative">
                              <div 
                                className="absolute w-2.5 h-2.5 -top-0.5 bg-yellow-400 rounded-full border border-black shadow shadow-yellow-500" 
                                style={{ left: `${percentVal}%` }}
                              />
                            </div>
                          </div>

                          <div className="text-[10px] text-zinc-500 font-sans border-t border-zinc-900 pt-2 leading-snug">
                            {uviAdv}
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* Pressure Widget */}
                  <div className="bg-zinc-950/80 border border-zinc-900 rounded-3xl p-4.5 flex flex-col justify-between" id="metric-bento-pressure">
                    <div className="flex items-center justify-between text-zinc-400 text-xs font-mono">
                      <span className="flex items-center gap-1.5">
                        <Gauge className="w-3.5 h-3.5 text-zinc-500" />
                        Pressure
                      </span>
                      <span className="text-[10px] text-zinc-550">Atmosphere</span>
                    </div>

                    <div className="my-3">
                      <div className="text-3xl font-sans font-light text-white leading-tight">
                        {weather.current.pressure} <span className="text-[10px] uppercase font-mono text-zinc-450">hPa</span>
                      </div>

                      <span className="inline-block text-[9px] font-mono text-zinc-500 uppercase mt-2">
                        {weather.current.pressure > 1014 
                          ? '▲ High Anti-Cyclone' 
                          : weather.current.pressure < 1010 
                          ? '▼ Low Cyclonic depression' 
                          : '● Stable Atmosphere'}
                      </span>
                    </div>

                    <div className="text-[10px] text-zinc-500 font-sans border-t border-zinc-900 pt-2 leading-relaxed">
                      Barometric fronts shape local precipitation patterns.
                    </div>
                  </div>

                  {/* Rain volume sum */}
                  <div className="bg-zinc-950/80 border border-zinc-900 rounded-3xl p-4.5 flex flex-col justify-between" id="metric-bento-precipitation">
                    <div className="flex items-center justify-between text-zinc-400 text-xs font-mono">
                      <span className="flex items-center gap-1.5">
                        <CloudRain className="w-3.5 h-3.5 text-zinc-500" />
                        Precipitation
                      </span>
                      <span className="text-[10px] text-zinc-550">Accumulated</span>
                    </div>

                    <div className="my-3">
                      <div className="text-3xl font-sans font-light text-white leading-tight">
                        {weather.current.precipitation} <span className="text-xs font-mono text-zinc-455">mm</span>
                      </div>
                      
                      <span className="inline-block text-[10px] font-mono text-zinc-500 mt-2">
                        {weather.current.precipitation > 0 ? '💧 Active shower falling' : 'No trace rains detected.'}
                      </span>
                    </div>

                    <div className="text-[10px] text-zinc-500 font-sans border-t border-zinc-900 pt-2 leading-snug">
                      Daily accumulated rain: <strong className="text-zinc-350 font-medium">{weather.daily[0].precipitationSum} mm</strong>.
                    </div>
                  </div>

                  {/* Cloud cover widget */}
                  <div className="bg-zinc-950/80 border border-zinc-900 rounded-3xl p-4.5 flex flex-col justify-between" id="metric-bento-clouds">
                    <div className="flex items-center justify-between text-zinc-400 text-xs font-mono">
                      <span className="flex items-center gap-1.5">
                        <Cloud className="w-3.5 h-3.5 text-zinc-500" />
                        Cloud Cover
                      </span>
                      <span className="text-[10px] text-zinc-550">Overhead</span>
                    </div>

                    <div className="my-3">
                      <div className="text-3xl font-sans font-light text-white leading-tight font-display">
                        {weather.current.cloudCover}%
                      </div>
                      
                      <span className="inline-block text-[9px] font-mono text-zinc-500 mt-2 uppercase font-medium">
                        {weather.current.cloudCover > 80 ? 'completely overcast' : weather.current.cloudCover < 20 ? 'mostly clear blue' : 'partly scattered'}
                      </span>
                    </div>

                    <div className="text-[10px] text-zinc-500 font-sans border-t border-zinc-900 pt-2 leading-snug">
                      Limits incoming ultraviolet radiation strength.
                    </div>
                  </div>

                </div>

              </motion.div>
            )}

            {/* WORKSPACE B: MACHINE LEARNING LAB (Complex algorithms, training dashboard) */}
            {activeTab === 'lab' && (
              <motion.div
                key="lab-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6"
                id="machine-learning-lab"
              >
                
                {/* 1. LEFT PANE: HYPERPARAMETER TUNING & FEATURING (SPAN 4) */}
                <div className="lg:col-span-4 flex flex-col gap-6">
                  
                  {/* Model selector & settings card */}
                  <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5" id="ml-hyperparams-box">
                    <div className="flex items-center gap-2 mb-4 pb-2 border-b border-zinc-900">
                      <Sliders className="w-4 h-4 text-white" />
                      <h3 className="text-xs uppercase font-mono tracking-wider font-bold text-zinc-300">
                        1. Hyperparameter Settings
                      </h3>
                    </div>

                    <div className="space-y-5 text-xs">
                      
                      {/* Model Architecture List */}
                      <div>
                        <label className="text-zinc-450 block font-mono text-[10px] uppercase tracking-wider mb-2">
                          Core Regression Algorithm
                        </label>
                        <div className="grid grid-cols-2 gap-2 text-center" id="algo-selection">
                          {[
                            { id: 'linear', name: 'Multiple OLS', desc: 'Least Squares' },
                            { id: 'ridge', name: 'Ridge (L2)', desc: 'Weight Decay' },
                            { id: 'polynomial', name: 'Polynomial', desc: 'Non-Linear' },
                            { id: 'knn', name: 'KNN Regressor', desc: 'Spatial Neighbors' },
                          ].map(item => (
                            <button
                              key={item.id}
                              onClick={() => setHyperparams(prev => ({ ...prev, modelType: item.id as MLModelType }))}
                              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                hyperparams.modelType === item.id
                                  ? 'bg-white border-white text-black'
                                  : 'bg-zinc-900/50 border-zinc-850 text-zinc-400 hover:border-zinc-800'
                              }`}
                            >
                              <div className="font-semibold text-[11px] leading-tight mb-0.5">{item.name}</div>
                              <span className={`text-[9px] block ${hyperparams.modelType === item.id ? 'text-zinc-650' : 'text-zinc-500'}`}>
                                {item.desc}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Training size split ratio */}
                      <div>
                        <div className="flex justify-between text-[11px] font-mono font-medium mb-1.5">
                          <span className="text-zinc-400">CHRONOLOGICAL SPLIT RATIO</span>
                          <span className="text-white">{(hyperparams.trainRatio * 100).toFixed(0)}% Train / {((1 - hyperparams.trainRatio) * 100).toFixed(0)}% Test</span>
                        </div>
                        <input
                          type="range"
                          min="0.5"
                          max="0.9"
                          step="0.05"
                          value={hyperparams.trainRatio}
                          onChange={(e) => setHyperparams(prev => ({ ...prev, trainRatio: parseFloat(e.target.value) }))}
                          className="w-full accent-white bg-zinc-900 cursor-pointer h-1.5 rounded-lg appearance-none"
                        />
                        <p className="text-[10px] text-zinc-550 italic mt-1 leading-normal">
                          Chronological splits prevent data leakage by training only on days 1-{Math.round(historicalData.length * hyperparams.trainRatio)} and testing on future days.
                        </p>
                      </div>

                      <div className="h-[1px] bg-zinc-900 my-4" />

                      {/* Continuous Settings for GD optimization */}
                      <AnimatePresence mode="popLayout">
                        {hyperparams.modelType !== 'knn' && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-4 overflow-hidden"
                            key="gd-configs"
                          >
                            {/* Learning Rate Slider */}
                            <div>
                              <div className="flex justify-between text-[11px] font-mono font-medium mb-1.5">
                                <span className="text-zinc-400">LR (LEARNING RATE - α)</span>
                                <span className="text-white font-semibold">{hyperparams.learningRate}</span>
                              </div>
                              <input
                                type="range"
                                min="0.01"
                                max="0.3"
                                step="0.01"
                                value={hyperparams.learningRate}
                                onChange={(e) => setHyperparams(prev => ({ ...prev, learningRate: parseFloat(e.target.value) }))}
                                className="w-full accent-white bg-zinc-900 cursor-pointer h-1.5 rounded-lg appearance-none"
                              />
                            </div>

                            {/* Epochs Slider */}
                            <div>
                              <div className="flex justify-between text-[11px] font-mono font-medium mb-1.5">
                                <span className="text-zinc-400">GRADIENT DESCENT EPOCHS</span>
                                <span className="text-white font-semibold">{hyperparams.epochs}</span>
                              </div>
                              <input
                                type="range"
                                min="50"
                                max="800"
                                step="25"
                                value={hyperparams.epochs}
                                onChange={(e) => setHyperparams(prev => ({ ...prev, epochs: parseInt(e.target.value) }))}
                                className="w-full accent-white bg-zinc-900 cursor-pointer h-1.5 rounded-lg appearance-none"
                              />
                            </div>
                          </motion.div>
                        )}

                        {/* Ridge Regularization lambda setting */}
                        {hyperparams.modelType === 'ridge' && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-1.5 overflow-hidden"
                            key="ridge-configs"
                          >
                            <div className="flex justify-between text-[11px] font-mono font-medium">
                              <span className="text-zinc-400">L2 PENALTY (LAMBDA - λ)</span>
                              <span className="text-white font-bold">{hyperparams.lambda.toFixed(1)}</span>
                            </div>
                            <input
                              type="range"
                              min="0.1"
                              max="15.0"
                              step="0.1"
                              value={hyperparams.lambda}
                              onChange={(e) => setHyperparams(prev => ({ ...prev, lambda: parseFloat(e.target.value) }))}
                              className="w-full accent-white bg-zinc-900 cursor-pointer h-1.5 rounded-lg appearance-none"
                            />
                            <p className="text-[10px] text-zinc-500 italic mt-1 leading-normal">
                              Higher L2 magnitudes force weight decay, shrinking learned climate multiplier parameters to prevent dangerous overfitting.
                            </p>
                          </motion.div>
                        )}

                        {/* Polynomial Degree setting */}
                        {hyperparams.modelType === 'polynomial' && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-1.5 overflow-hidden font-mono"
                            key="poly-configs"
                          >
                            <label className="text-zinc-400 block font-mono text-[10px] uppercase tracking-wider mb-2">
                              Polynomial Degree (Feature Multiplier Expansion)
                            </label>
                            <div className="grid grid-cols-3 gap-2 text-center" id="poly-selection">
                              {[1, 2, 3].map(deg => (
                                <button
                                  key={deg}
                                  onClick={() => setHyperparams(prev => ({ ...prev, polyDegree: deg }))}
                                  className={`p-2 rounded-xl border text-[11px] font-bold cursor-pointer transition-all ${
                                    hyperparams.polyDegree === deg
                                      ? 'bg-zinc-100 text-black border-zinc-100'
                                      : 'bg-zinc-900 border-zinc-850 text-zinc-400 hover:border-zinc-800'
                                  }`}
                                >
                                  Degree {deg === 1 ? '1 (Linear)' : deg === 2 ? '2 (Quadratic)' : '3 (Cubic)'}
                                </button>
                              ))}
                            </div>
                          </motion.div>
                        )}

                        {/* KNN neighbours block */}
                        {hyperparams.modelType === 'knn' && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-2 overflow-hidden"
                            key="knn-configs"
                          >
                            <div className="flex justify-between text-[11px] font-mono font-medium">
                              <span className="text-zinc-400">NEIGHBOR COUNT (K NEIGHBORS)</span>
                              <span className="text-white font-bold">{hyperparams.kNeighbors} Neighbors</span>
                            </div>
                            <input
                              type="range"
                              min="1"
                              max="7"
                              step="1"
                              value={hyperparams.kNeighbors}
                              onChange={(e) => setHyperparams(prev => ({ ...prev, kNeighbors: parseInt(e.target.value) }))}
                              className="w-full accent-white bg-zinc-900 cursor-pointer h-1.5 rounded-lg appearance-none"
                            />
                            <p className="text-[10px] text-zinc-550 italic leading-relaxed">
                              In KNN model regression, test predictions are calculated as the mean temperature of the K statistically nearest days in normalized metric space.
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>

                    </div>
                  </div>

                  {/* Feature selection parameters card */}
                  <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5" id="feature-toggles-box">
                    <div className="flex items-center gap-2 mb-4 pb-2 border-b border-zinc-900">
                      <SlidersHorizontal className="w-4 h-4 text-white" />
                      <h3 className="text-xs uppercase font-mono tracking-wider font-bold text-zinc-300">
                        2. Feature Matrix Design
                      </h3>
                    </div>

                    <p className="text-[10.5px] text-zinc-500 mb-3.5 leading-relaxed">
                      Select which meteorological characteristics should be scaled and fed into the regression feature matrix.
                    </p>

                    <div className="space-y-2" id="feature-checks-wrap">
                      {FEATURE_INFO.map(feat => {
                        const isSelected = hyperparams.selectedFeatures.includes(feat.id);
                        return (
                          <div
                            key={feat.id}
                            onClick={() => handleToggleFeature(feat.id)}
                            className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex items-center justify-between gap-3 ${
                              isSelected 
                                ? 'bg-zinc-900/60 border-zinc-700/80 text-white' 
                                : 'bg-zinc-950 border-zinc-900 text-zinc-500 hover:text-zinc-400 hover:border-zinc-850'
                            }`}
                          >
                            <div>
                              <div className="font-semibold text-xs leading-none">{feat.name}</div>
                              <span className="text-[9.5px] text-zinc-500 block mt-1 leading-none">{feat.desc}</span>
                            </div>

                            <div className={`w-4 h-4 rounded flex items-center justify-center border transition-all ${
                              isSelected ? 'bg-white border-white text-black' : 'border-zinc-800 bg-zinc-950'
                            }`}>
                              {isSelected && <span className="text-[10px] font-bold">✓</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                </div>

                {/* 2. RIGHT PANE: SCORES, CHARTS & COEFFICIENTS (SPAN 8) */}
                <div className="lg:col-span-8 flex flex-col gap-6">
                  
                  {/* Performance Indicators Grid */}
                  {mlResult && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="ml-metrics-strip">
                      {/* Metric 1: R-squared test score */}
                      <div className="bg-zinc-950 border border-zinc-900 rounded-2xl p-4 flex flex-col justify-between">
                        <div>
                          <span className="block text-[10px] font-mono uppercase text-zinc-500 tracking-wider">
                            R-Squared Variance Score (R²)
                          </span>
                          <span className="text-3xl font-light font-display text-white block mt-1">
                            {mlResult.testMetrics.r2.toFixed(3)}
                          </span>
                        </div>
                        <div className="border-t border-zinc-900/60 pt-2 mt-2 flex items-center justify-between text-[10px] font-mono text-zinc-400">
                          <span>Train: {mlResult.trainMetrics.r2.toFixed(3)}</span>
                          <span className={mlResult.testMetrics.r2 > 0.65 ? 'text-green-400' : 'text-amber-500'}>
                            {mlResult.testMetrics.r2 > 0.65 ? 'Strong Fit' : 'Mild Fit'}
                          </span>
                        </div>
                      </div>

                      {/* Metric 2: Mean Absolute Error */}
                      <div className="bg-zinc-950 border border-zinc-900 rounded-2xl p-4 flex flex-col justify-between">
                        <div>
                          <span className="block text-[10px] font-mono uppercase text-zinc-500 tracking-wider">
                            Mean Absolute Error (MAE)
                          </span>
                          <span className="text-3xl font-light font-display text-white block mt-1">
                            {unit === 'C' ? `${mlResult.testMetrics.mae.toFixed(2)} °C` : `${(mlResult.testMetrics.mae * 1.8).toFixed(2)} °F`}
                          </span>
                        </div>
                        <div className="border-t border-zinc-900/60 pt-2 mt-2 flex items-center justify-between text-[10px] font-mono text-zinc-400">
                          <span>Train: {unit === 'C' ? `${mlResult.trainMetrics.mae.toFixed(2)} °C` : `${(mlResult.trainMetrics.mae * 1.8).toFixed(2)} °F`}</span>
                          <span className="text-zinc-500">lower is better</span>
                        </div>
                      </div>

                      {/* Metric 3: Total dataset size */}
                      <div className="bg-zinc-950 border border-zinc-900 rounded-2xl p-4 flex flex-col justify-between">
                        <div>
                          <span className="block text-[10px] font-mono uppercase text-zinc-500 tracking-wider">
                            Training Volume
                          </span>
                          <span className="text-3xl font-light font-display text-white block mt-1">
                            {historicalData.length} Days
                          </span>
                        </div>
                        <div className="border-t border-zinc-900/60 pt-2 mt-2 flex items-center justify-between text-[10px] font-mono text-zinc-400">
                          <span>Train Set: {mlResult.trainPredictions.length} d</span>
                          <span>Test Set: {mlResult.testPredictions.length} d</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Diagnostic Scorecard details */}
                  {mlResult && (() => {
                    const status = getModelFitDiagnosis(mlResult.trainMetrics.r2, mlResult.testMetrics.r2);
                    return (
                      <div className={`p-4 rounded-2xl ${status.style} flex items-start gap-3`} id="fit-card-opinion">
                        <Info className="w-5 h-5 shrink-0 mt-0.5" />
                        <div className="text-xs shrink">
                          <h4 className="font-bold underline uppercase tracking-wider mb-1 font-mono text-[10px]">{status.label}</h4>
                          <p className="leading-relaxed text-zinc-300">{status.desc}</p>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Main predictive accuracy charting space */}
                  <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5" id="predictions-plot-box">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 border-b border-zinc-900 pb-3 gap-2">
                      <div>
                        <h3 className="text-xs uppercase font-mono tracking-wider font-bold text-zinc-300 flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-zinc-500" />
                          Regression Fit: Actuals vs Prediction Plot
                        </h3>
                        <p className="text-[10px] text-zinc-500 font-mono mt-0.5">Timeline chronological split marked by dividing column</p>
                      </div>

                      <div className="flex items-center gap-3 text-[9px] font-mono uppercase bg-zinc-900 px-3 py-1.5 rounded-lg border border-zinc-800">
                        <div className="flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-white block" />
                          <span>Actual Daily Temp</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 block" />
                          <span>ML Predicted Temp</span>
                        </div>
                      </div>
                    </div>

                    {/* Chart plotting zone using Recharts */}
                    {isTraining ? (
                      <div className="w-full h-72 flex items-center justify-center bg-zinc-950 text-xs text-zinc-550 animate-pulse">
                        Retraining Regression Matrix...
                      </div>
                    ) : plotData.length === 0 ? (
                      <div className="w-full h-72 flex items-center justify-center bg-zinc-950 text-xs text-zinc-500">
                        No prediction data compiled. Select features to train.
                      </div>
                    ) : (
                      <div className="w-full h-72" id="prediction-recharts">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart
                            data={plotData}
                            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                          >
                            <defs>
                              <linearGradient id="colorActual" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#fff" stopOpacity={0.15}/>
                                <stop offset="95%" stopColor="#fff" stopOpacity={0}/>
                              </linearGradient>
                              <linearGradient id="colorPredicted" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.12}/>
                                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#111" />
                            <XAxis 
                              dataKey="formattedDate" 
                              stroke="#555" 
                              fontSize={10} 
                              tickLine={false} 
                            />
                            <YAxis 
                              stroke="#555" 
                              fontSize={10} 
                              tickLine={false} 
                              domain={['auto', 'auto']}
                            />
                            <Tooltip 
                              contentStyle={{ 
                                backgroundColor: '#09090b', 
                                borderColor: '#18181b', 
                                borderRadius: '12px',
                                fontSize: '11px',
                                fontFamily: 'monospace'
                              }}
                              itemStyle={{ color: '#fff' }}
                            />
                            
                            {/* Reference boundary line between chronological train splitting */}
                            <Area 
                              type="monotone" 
                              dataKey="Actual Temp" 
                              stroke="#ffffff" 
                              strokeWidth={1.8} 
                              fillOpacity={1} 
                              fill="url(#colorActual)" 
                            />
                            <Area 
                              type="monotone" 
                              dataKey="Predicted Temp" 
                              stroke="#f59e0b" 
                              strokeWidth={1.8} 
                              strokeDasharray={({ payload }) => payload.date > trainSplitDate ? "4 4" : "0"}
                              fillOpacity={1} 
                              fill="url(#colorPredicted)" 
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                        <div className="flex justify-between items-center px-4 pt-1 font-mono text-[9px] text-zinc-500">
                          <span>← PAST: TRAINING ZONE Days 1-{trainSplitLabelIndex+1}</span>
                          <span>FUTURE: GENERALIZATION TEST ZONE →</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Gradient descent loss charting & learned feature weights */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    
                    {/* Panel A: Training loss descent history */}
                    <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5" id="ml-loss-epochs">
                      <h3 className="text-xs uppercase font-mono tracking-wider font-bold text-zinc-350 mb-3 flex items-center gap-1.5 border-b border-zinc-900 pb-2">
                        <Binary className="w-3.5 h-3.5 text-zinc-500" />
                        Optimization: Mean Squared Error (MSE)
                      </h3>

                      {hyperparams.modelType === 'knn' ? (
                        <div className="h-44 flex flex-col items-center justify-center bg-zinc-950 text-center p-4">
                          <Activity className="w-7 h-7 text-zinc-650 mb-1.5" />
                          <span className="text-[11px] text-zinc-400 font-mono">KNN Non-Parametric Model</span>
                          <p className="text-[10px] text-zinc-600 mt-1 uppercase max-w-[200px] mx-auto">
                            KNN works by spatial neighborhood queries, optimizing zero global weights.
                          </p>
                        </div>
                      ) : mlResult && mlResult.lossHistory.length > 0 ? (
                        <div className="w-full h-44">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart
                              data={mlResult.lossHistory.slice(0, 80).map((loss, idx) => ({ epoch: idx + 1, 'Loss (MSE)': loss }))}
                              margin={{ top: 5, right: 10, left: -25, bottom: 0 }}
                            >
                              <CartesianGrid stroke="#111" strokeDasharray="3 3" />
                              <XAxis dataKey="epoch" stroke="#444" fontSize={9} />
                              <YAxis stroke="#444" fontSize={9} />
                              <Tooltip contentStyle={{ backgroundColor: '#09090b', borderColor: '#18181b', fontSize: '10px' }} />
                              <Line type="monotone" dataKey="Loss (MSE)" stroke="#ffff" strokeWidth={1} dot={false} />
                            </LineChart>
                          </ResponsiveContainer>
                          <span className="block text-center text-[9px] font-mono text-zinc-500 mt-1 uppercase tracking-wide">
                            First 80 Gradient Descent Learning Epochs
                          </span>
                        </div>
                      ) : (
                        <div className="h-44 flex items-center justify-center text-xs text-zinc-550 italic">
                          Retraining optimization curves...
                        </div>
                      )}
                    </div>

                    {/* Panel B: Parameter weights coefficient vector diagnostics */}
                    <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5" id="learned-parameters-vector">
                      <h3 className="text-xs uppercase font-mono tracking-wider font-bold text-zinc-350 mb-3 flex items-center gap-1.5 border-b border-zinc-900 pb-2">
                        <Cpu className="w-3.5 h-3.5 text-zinc-500" />
                        Learned Model Coefficients (θ)
                      </h3>

                      {hyperparams.modelType === 'knn' ? (
                        <div className="h-44 flex flex-col items-center justify-center bg-zinc-950 text-center p-4">
                          <SlidersHorizontal className="w-7 h-7 text-zinc-650 mb-1.5" />
                          <span className="text-[11px] text-zinc-400 font-mono">Dynamic Similarity Anchors</span>
                          <p className="text-[10px] text-zinc-600 mt-1 uppercase max-w-[200px] leading-relaxed mx-auto">
                            spatial indices are resolved instantly based on euclidean distances.
                          </p>
                        </div>
                      ) : mlResult && mlResult.weights ? (
                        <div className="space-y-2.5 max-h-44 overflow-y-auto pr-1">
                          {/* Intercept display */}
                          <div className="flex items-center justify-between text-xs font-mono font-bold bg-zinc-900 px-2.5 py-1.5 border border-zinc-850 rounded-lg">
                            <span className="text-zinc-400 font-bold uppercase text-[9px]">Model Intercept (θ₀)</span>
                            <span className="text-white">{unit === 'C' ? `${mlResult.weights.intercept.toFixed(2)} °C` : `${(mlResult.weights.intercept * 1.8).toFixed(2)} °F`}</span>
                          </div>

                          {/* Individual weights */}
                          {Object.entries(mlResult.weights.coefficients).map(([featId, coeffVal]) => {
                            const coefficient = coeffVal as number;
                            const absW = Math.abs(coefficient);
                            const percentWidth = Math.max(8, Math.min(100, absW * 25));
                            const isPositive = coefficient >= 0;

                            return (
                              <div key={featId} className="space-y-1">
                                <div className="flex justify-between text-[11px] font-mono leading-none">
                                  <span className="text-zinc-300 font-medium truncate max-w-[170px]">{featId}</span>
                                  <span className={`font-bold ${isPositive ? 'text-amber-400' : 'text-blue-400'}`}>
                                    {coefficient > 0 ? '+' : ''}{coefficient.toFixed(3)}
                                  </span>
                                </div>
                                
                                {/* Color bar representing weight influence */}
                                <div className="w-full h-1 bg-zinc-900 rounded-full overflow-hidden relative">
                                  <div 
                                    className={`absolute h-full rounded-full ${isPositive ? 'bg-amber-400' : 'bg-blue-400'}`}
                                    style={{
                                      left: isPositive ? '50%' : 'auto',
                                      right: !isPositive ? '50%' : 'auto',
                                      width: `${percentWidth / 2}%`
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="h-44 flex items-center justify-center text-xs text-zinc-550 italic">
                          Weights not loaded.
                        </div>
                      )}
                    </div>

                  </div>

                  {/* 3. Seven Day Out Of Sample Outlook predictions calendar box */}
                  {mlResult && mlResult.nextWeekPredictions && (
                    <div className="bg-zinc-950 border border-zinc-900 rounded-3xl p-5" id="out-of-sample-forecast">
                      <div className="flex items-center gap-2 mb-4 pb-2 border-b border-zinc-900">
                        <TrendingUp className="w-4 h-4 text-white hover:scale-105 transition-all" />
                        <div>
                          <h3 className="text-xs uppercase font-mono tracking-wider font-bold text-zinc-300">
                            3. ML Autoregressive Temperature Estimations
                          </h3>
                          <p className="text-[10px] text-zinc-500 font-mono mt-0.5">Calculated recursive out-of-sample predictions for next week temperature trends</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 xs:grid-cols-4 sm:grid-cols-7 gap-2.5" id="out-of-sample-daily">
                        {mlResult.nextWeekPredictions.map((futureItem, idx) => {
                          const futDateObj = new Date(futureItem.date + 'T00:00:00');
                          const weekdayLabel = futDateObj.toLocaleDateString('en', { weekday: 'short' });
                          const numericLabel = futDateObj.toLocaleDateString('en', { month: 'numeric', day: 'numeric' });

                          return (
                            <div 
                              key={futureItem.date}
                              className="bg-zinc-900/40 border border-zinc-850 p-2.5 rounded-2xl text-center flex flex-col justify-between items-center transition-all hover:bg-zinc-900"
                            >
                              <div className="font-mono">
                                <span className="block text-[11px] text-white font-bold">{weekdayLabel}</span>
                                <span className="block text-[9px] text-zinc-550 uppercase">{numericLabel}</span>
                              </div>

                              <div className="my-2 select-none">
                                <Thermometer className={`w-5 h-5 mx-auto ${futureItem.predictedTemp > 24 ? 'text-amber-500' : 'text-blue-400'}`} />
                              </div>

                              <span className="text-sm font-semibold tracking-tight text-white block">
                                {formatTemp(futureItem.predictedTemp)}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <p className="text-[10.5px] text-zinc-500 font-sans mt-3.5 leading-relaxed bg-zinc-900/40 border border-zinc-908/30 p-3 rounded-xl italic">
                        <strong>Autoregressive loop method:</strong> Predicted estimations are fed recursively into yesterday's temperature factor parameter (<span className="text-zinc-300">prevTemperature</span>) to step-forecast consecutive out-of-sample days in sequence.
                      </p>
                    </div>
                  )}

                </div>

              </motion.div>
            )}

          </AnimatePresence>
        )}

      </main>

      {/* Styled simple footer */}
      <footer className="max-w-6xl mx-auto w-full text-center mt-12 pt-6 border-t border-zinc-900/60" id="weather-desktop-footer">
        <p className="text-[10px] text-zinc-650 font-mono max-w-4xl mx-auto leading-relaxed">
          SkyCast is an authentic offline-first machine learning statistical suite. Atmospheric geocoding coordinate details are fetched from public server parameters. Linear modeling, loss decay, and recursive forecasting functions are executed completely inside your browser's compilation threads using zero AI models or deep LLM APIs.
        </p>
      </footer>
    </div>
  );
}
