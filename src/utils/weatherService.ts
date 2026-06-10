import { WeatherData, CurrentWeather, HourlyForecast, DailyForecast, CitySearchResult } from '../types';

/**
 * Fetches full weather details from Open-Meteo for a given latitude and longitude.
 */
export async function fetchWeatherData(
  latitude: number,
  longitude: number,
  cityName: string,
  countryName?: string
): Promise<WeatherData> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,uv_index&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&timezone=auto`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Failed to retrieve meteorological payload from Open-Meteo.');
  }

  const raw = await response.json();

  // Extract current
  const currentRaw = raw.current;
  const current: CurrentWeather = {
    time: currentRaw.time,
    temperature: currentRaw.temperature_2m,
    humidity: currentRaw.relative_humidity_2m,
    apparentTemperature: currentRaw.apparent_temperature,
    isDay: currentRaw.is_day !== 0,
    precipitation: currentRaw.precipitation,
    weatherCode: currentRaw.weather_code,
    cloudCover: currentRaw.cloud_cover,
    pressure: currentRaw.pressure_msl,
    windSpeed: currentRaw.wind_speed_10m,
    windDirection: currentRaw.wind_direction_10m,
    uvIndex: currentRaw.uv_index ?? 0,
  };

  // Build hourly array including past hours (e.g., preceding 6 hours and next 18 hours to make a 24-hour timeline)
  const hourly: HourlyForecast[] = [];
  const currentHourString = currentRaw.time; // Format: "2026-06-10T10:00" or similar ISO
  
  let currentIndex = raw.hourly.time.findIndex((t: string) => t >= currentHourString);
  if (currentIndex === -1) {
    currentIndex = 0;
  }
  
  // Show 6 hours in the past, and remaining 18 hours in the future to complete 24 hours
  const pastHoursOffset = 6;
  const startIndex = Math.max(0, currentIndex - pastHoursOffset);
  const endIndex = Math.min(startIndex + 24, raw.hourly.time.length);
  
  for (let i = startIndex; i < endIndex; i++) {
    hourly.push({
      time: raw.hourly.time[i],
      temp: raw.hourly.temperature_2m[i],
      humidity: raw.hourly.relative_humidity_2m[i],
      pop: raw.hourly.precipitation_probability[i] ?? 0,
      weatherCode: raw.hourly.weather_code[i],
      windSpeed: raw.hourly.wind_speed_10m[i],
    });
  }

  // Build daily forecast array (usually 7 days)
  const daily: DailyForecast[] = [];
  const dailyCount = raw.daily.time.length;
  for (let i = 0; i < dailyCount; i++) {
    daily.push({
      date: raw.daily.time[i],
      weatherCode: raw.daily.weather_code[i],
      tempMax: raw.daily.temperature_2m_max[i],
      tempMin: raw.daily.temperature_2m_min[i],
      sunrise: raw.daily.sunrise[i],
      sunset: raw.daily.sunset[i],
      uvIndexMax: raw.daily.uv_index_max[i] ?? 0,
      precipitationSum: raw.daily.precipitation_sum[i] ?? 0,
      popMax: raw.daily.precipitation_probability_max[i] ?? 0,
      windSpeedMax: raw.daily.wind_speed_10m_max[i] ?? 0,
    });
  }

  return {
    latitude: raw.latitude,
    longitude: raw.longitude,
    cityName,
    countryName,
    current,
    hourly,
    daily,
  };
}

/**
 * Searches for geographical locations matching the search term using Open-Meteo's Geocoding API.
 */
export async function searchLocations(query: string): Promise<CitySearchResult[]> {
  if (!query.trim() || query.length < 2) return [];
  const encodedQuery = encodeURIComponent(query.trim());
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodedQuery}&count=6&language=en&format=json`;

  try {
    const response = await fetch(url);
    if (!response.ok) return [];
    const data = await response.json();
    if (!data.results || !Array.isArray(data.results)) return [];

    return data.results.map((item: any) => ({
      id: item.id,
      name: item.name,
      latitude: item.latitude,
      longitude: item.longitude,
      country: item.country,
      admin1: item.admin1,
    }));
  } catch (error) {
    console.error('Error during geocoding search:', error);
    return [];
  }
}

/**
 * Performs Reverse Geocoding to determine city name from latitude & longitude
 */
export async function reverseGeocode(latitude: number, longitude: number): Promise<{ name: string; country?: string }> {
  try {
    // Attempt BigDataCloud reverse geocoding - free, reliable, no rate limiting for basic lookup
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;
    const response = await fetch(url);
    if (response.ok) {
      const data = await response.json();
      const city = data.city || data.locality || data.principalSubdivision || 'Unknown Location';
      return {
        name: city,
        country: data.countryName,
      };
    }
  } catch (err) {
    console.warn('BigDataCloud reverse geocode failed, using generic display name:', err);
  }

  return { name: `Position (${latitude.toFixed(2)}, ${longitude.toFixed(2)})` };
}
