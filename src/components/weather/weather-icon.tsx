import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from "lucide-react";

export function WeatherIcon({ condition, className = "h-7 w-7" }: { condition: string; className?: string }) {
  const text = condition.toLowerCase();
  const Icon = /thunder/.test(text) ? CloudLightning
    : /snow|flurr/.test(text) ? CloudSnow
    : /rain|drizzle|shower/.test(text) ? CloudRain
    : /fog/.test(text) ? CloudFog
    : /clear|sunny/.test(text) ? Sun
    : /overcast/.test(text) ? Cloud
    : CloudSun;
  return <Icon aria-hidden="true" className={className} />;
}
