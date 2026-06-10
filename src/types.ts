export interface CitySearchResult {
  id: string | number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string; // State or province
}

export interface CurrentWeather {
  time: string;
  temperature: number;
  humidity: number;
  apparentTemperature: number;
  isDay: boolean;
  precipitation: number;
  weatherCode: number;
  cloudCover: number;
  pressure: number;
  windSpeed: number;
  windDirection: number;
  uvIndex: number;
}

export interface HourlyForecast {
  time: string;
  temp: number;
  humidity: number;
  pop: number; // Probability of precipitation %
  weatherCode: number;
  windSpeed: number;
}

export interface DailyForecast {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  sunrise: string;
  sunset: string;
  uvIndexMax: number;
  precipitationSum: number;
  popMax: number;
  windSpeedMax: number;
}

export interface WeatherData {
  latitude: number;
  longitude: number;
  cityName: string;
  countryName?: string;
  current: CurrentWeather;
  hourly: HourlyForecast[];
  daily: DailyForecast[];
}

// Machine Learning Types
export interface HistoricalRecord {
  date: string;
  temperature: number;      // Target prediction label (Y)
  humidity: number;         // Feature 1
  pressure: number;         // Feature 2
  windSpeed: number;        // Feature 3
  precipitation: number;    // Feature 4
  cloudCover: number;       // Feature 5
  seasonalSine: number;     // Feature 6: cyclical season representation
  seasonalCosine: number;   // Feature 7
  prevTemperature: number;  // Feature 8: Yesterday's temperature (Lag-1)
}

export type MLModelType = 'linear' | 'ridge' | 'polynomial' | 'knn';

export interface MLHyperparameters {
  modelType: MLModelType;
  learningRate: number;      // Gradient descent learning speed
  epochs: number;            // Number of training iterations
  trainRatio: number;        // Train/Test split ratio (e.g. 0.8 means 80% train)
  selectedFeatures: string[];// array of active feature names
  lambda: number;            // Ridge L2 regularization magnitude
  polyDegree: number;        // Polynomial degree expansion (1, 2, or 3)
  kNeighbors: number;        // KNN neighborhood parameter (1 to 7)
}

export interface MLEvaluationMetrics {
  r2: number;                // R-Squared (Coeff of Determination)
  mse: number;               // Mean Squared Error
  mae: number;               // Mean Absolute Error
}

export interface MLWeights {
  intercept: number;
  coefficients: Record<string, number>;
}

export interface MLTrainResult {
  weights?: MLWeights;
  trainMetrics: MLEvaluationMetrics;
  testMetrics: MLEvaluationMetrics;
  lossHistory: number[];     // MSE value at each training epoch
  trainPredictions: { date: string; actual: number; predicted: number }[];
  testPredictions: { date: string; actual: number; predicted: number }[];
  nextWeekPredictions: { date: string; predictedTemp: number; isPrediction: boolean }[];
}
