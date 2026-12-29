export type Point = [number, number];
export type Pin = { id: string; name: string; point: Point; tone?: string };
export type MapProps = {
  pins: Pin[]; focus?: string; onPin?: (id:string)=>void; select?:(value:Point)=>void;
  route?:Point[]; zoom?:number; height?:number;
};
export const styleUrl = process.env.EXPO_PUBLIC_OPENFREEMAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/liberty';
export function coordinate(longitude:unknown, latitude:unknown):Point | undefined {
  if(typeof longitude !== 'number' || typeof latitude !== 'number' || !Number.isFinite(longitude) || !Number.isFinite(latitude) || Math.abs(longitude)>180 || Math.abs(latitude)>85.05112878) return;
  return [longitude,latitude];
}
export function viewport(pins: Pin[], focus?:string) {
  const target=pins.find(p=>p.id===focus);
  if(target || pins.length===1) return {center:(target??pins[0]).point};
  if (!pins.length) return;
  const xs=pins.map(p=>p.point[0]), ys=pins.map(p=>p.point[1]);
  const bounds:[number,number,number,number]=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  if(bounds[0]===bounds[2]&&bounds[1]===bounds[3]) return {center:pins[0].point};
  return {bounds};
}
export function locationURL([lng,lat]:Point){
  return 'https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lng+'#map=17/'+lat+'/'+lng;
}
export function routeData(points:Point[]):GeoJSON.Feature<GeoJSON.LineString>{
  return {type:'Feature',properties:{},geometry:{type:'LineString',coordinates:points}};
}
