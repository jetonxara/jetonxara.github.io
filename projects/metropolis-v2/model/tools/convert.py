import zipfile,csv,io,json,collections
from pathlib import Path
z=zipfile.ZipFile('gtfs.zip')
def rows(name):return csv.DictReader(io.TextIOWrapper(z.open(name+'.txt'),encoding='utf-8-sig'))
def xy(a,b):return [round((float(b)-19.81878)*83595.47563682686,1),round((41.32748-float(a))*111110,1)]
def sec(t):
 h,m,s=map(int,t.split(':'));return h*3600+m*60+s
routes={r['route_id']:[r['route_short_name'],r['route_long_name'],'#'+r['route_color']] for r in rows('routes')}
stops={r['stop_id']:[r['stop_name'],*xy(r['stop_lat'],r['stop_lon'])] for r in rows('stops')}
shapes=collections.defaultdict(list)
for r in rows('shapes'):
 shapes[r['shape_id']].append([int(r['shape_pt_sequence']),*xy(r['shape_pt_lat'],r['shape_pt_lon']),round(float(r['shape_dist_traveled']),1)])
for key,v in shapes.items():shapes[key]=[a[1:] for a in sorted(v)]
calendar={r['service_id']:[r['start_date'],r['end_date'],''.join(list(r.values())[1:8]),{}] for r in rows('calendar')}
for r in rows('calendar_dates'):calendar.setdefault(r['service_id'],['0','0','0000000',{}])[3][r['date']]=int(r['exception_type'])
services=list(calendar)
t=collections.defaultdict(list)
for r in rows('stop_times'):
 t[r['trip_id']].append([int(r['stop_sequence']),r['stop_id'],sec(r['arrival_time']),sec(r['departure_time']),round(float(r['shape_dist_traveled']))])
patterns={};trips=[];patternsList=[]
for r in rows('trips'):
 v=sorted(t[r['trip_id']]);start=v[0][2];sh=r['shape_id']
 assert sh in shapes
 pattern=(sh,r['route_id'],r['trip_headsign'],tuple((s,a-start,b-start,d) for i,s,a,b,d in v))
 if pattern not in patterns:
  patterns[pattern]=len(patterns);patternsList.append(pattern)
 trips.append([services.index(r['service_id']),patterns[pattern],start,v[-1][3],r['trip_id']])
info=next(rows('feed_info'))
out=dict(version=info['feed_version'],credit=info['license_attribution_text'],license=info['license'],routes=routes,stops=stops,shapes=shapes,calendar=list(calendar.values()),patterns=patternsList,trips=trips)
print({k:len(v) for k,v in out.items()},max(r[3] for r in trips))
Path('Metropolis/data/transit.js').write_text('// Schedule data created and provided by Municipality of Tirana, Directorate of Transportation and Road Traffic. CC BY-SA 4.0. Converted to projected metres and relative stop times.\nwindow.TRANSIT='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
