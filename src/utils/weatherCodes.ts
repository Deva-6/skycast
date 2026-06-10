import { 
  Sun, 
  CloudSun, 
  Cloud, 
  CloudFog, 
  CloudDrizzle, 
  CloudRain, 
  CloudSnow, 
  CloudLightning,
  LucideIcon
} from 'lucide-react';

export interface WeatherCondition {
  label: string;
  icon: LucideIcon;
  color: string; // Tailwind color class
}

export function getWeatherCondition(code: number, isDay: boolean = true): WeatherCondition {
  // WMO Weather interpretation codes (WW)
  switch (code) {
    case 0:
      return {
        label: isDay ? 'Clear Sky' : 'Clear Night',
        icon: Sun,
        color: isDay ? 'text-amber-400' : 'text-slate-300'
      };
    case 1:
      return {
        label: isDay ? 'Mainly Clear' : 'Partly Cloudy',
        icon: CloudSun,
        color: 'text-amber-200'
      };
    case 2:
      return {
        label: 'Partly Cloudy',
        icon: CloudSun,
        color: 'text-slate-300'
      };
    case 3:
      return {
        label: 'Overcast',
        icon: Cloud,
        color: 'text-slate-400'
      };
    case 45:
    case 48:
      return {
        label: 'Foggy',
        icon: CloudFog,
        color: 'text-zinc-400'
      };
    case 51:
    case 53:
    case 55:
      return {
        label: 'Light Drizzle',
        icon: CloudDrizzle,
        color: 'text-sky-300'
      };
    case 56:
    case 57:
      return {
        label: 'Freezing Drizzle',
        icon: CloudSnow,
        color: 'text-blue-300'
      };
    case 61:
      return {
        label: 'Light Rain',
        icon: CloudRain,
        color: 'text-sky-400'
      };
    case 63:
      return {
        label: 'Moderate Rain',
        icon: CloudRain,
        color: 'text-blue-400'
      };
    case 65:
      return {
        label: 'Heavy Rain',
        icon: CloudRain,
        color: 'text-blue-500 font-bold'
      };
    case 66:
    case 67:
      return {
        label: 'Freezing Rain',
        icon: CloudSnow,
        color: 'text-indigo-300'
      };
    case 71:
    case 73:
    case 75:
      return {
        label: 'Snowfall',
        icon: CloudSnow,
        color: 'text-zinc-100 animate-pulse'
      };
    case 77:
      return {
        label: 'Snow Grains',
        icon: CloudSnow,
        color: 'text-zinc-200'
      };
    case 80:
    case 81:
    case 82:
      return {
        label: 'Rain Showers',
        icon: CloudRain,
        color: 'text-sky-500'
      };
    case 85:
    case 86:
      return {
        label: 'Snow Showers',
        icon: CloudSnow,
        color: 'text-zinc-300'
      };
    case 95:
      return {
        label: 'Thunderstorm',
        icon: CloudLightning,
        color: 'text-yellow-400'
      };
    case 96:
    case 99:
      return {
        label: 'Thunderstorm with Hail',
        icon: CloudLightning,
        color: 'text-yellow-500 font-bold'
      };
    default:
      return {
        label: 'Unknown Conditions',
        icon: Cloud,
        color: 'text-slate-400'
      };
  }
}
