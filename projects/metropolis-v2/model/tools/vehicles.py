"""Convert an authorized GTFS Realtime VehiclePositions feed to a local snapshot."""
import json, os, time, urllib.request
from pathlib import Path
from google.transit import gtfs_realtime_pb2 as gt
root=Path(__file__).resolve().parents[1]
url=os.environ['VEHICLE_URL']
if not url.startswith('https://'):
    raise SystemExit('Set VEHICLE_URL to your HTTPS endpoint')
while True:
    try:
        feed=gt.FeedMessage()
        with urllib.request.urlopen(url,timeout=12) as response:
            feed.ParseFromString(response.read(12000000))
        if feed.header.incrementality != 0:
            raise ValueError('Full snapshots required')
        items=[]
        for entry in feed.entity:
            v=entry.vehicle
            if entry.is_deleted or not v.HasField('position') or not v.trip.route_id or not v.timestamp:
                continue
            items.append(dict(route=v.trip.route_id,trip=v.trip.trip_id,lat=v.position.latitude,
                              lon=v.position.longitude,bearing=v.position.bearing,time=v.timestamp))
        tmp=root/'vehicles.tmp'
        tmp.write_text(json.dumps({'vehicles':items},allow_nan=False),encoding='utf-8')
        tmp.replace(root/'vehicles.json')
        print('Vehicle reports',len(items),flush=True)
    except Exception as exc:
        print('Update failed',type(exc).__name__,flush=True)
    time.sleep(45)
