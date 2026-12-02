import asyncio, json, ssl, sys, websockets

TARGET = sys.argv[1]
cfg = json.load(open('/home/user/.doubao/agent_mode/workspace/.user_skills/home-assistant-controller/config.json'))
WS = cfg['ha_url'].rstrip('/').replace('https://', 'wss://') + '/api/websocket'
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE
REPO = '1465370416'


async def call(ws, i, typ, payload=None):
    msg = {"id": i, "type": typ}
    if payload:
        msg.update(payload)
    await ws.send(json.dumps(msg))
    while True:
        r = json.loads(await ws.recv())
        if r.get("id") == i:
            return r


async def main():
    async with websockets.connect(WS, max_size=50 * 1024 * 1024, ssl=ctx, ping_interval=20) as ws:
        await ws.recv()
        await ws.send(json.dumps({"type": "auth", "access_token": cfg['ha_token']}))
        await ws.recv()
        r = await call(ws, 1, "marketplace/repositories/list")
        res = r.get('result')
        items = res if isinstance(res, list) else (res or {}).get('repositories', [])
        print('listed', len(items), flush=True)
        await call(ws, 2, "marketplace/repository/refresh", {"repository": REPO})
        for k in range(60):
            r = await call(ws, 10 + k, "marketplace/repository/info", {"repository_id": REPO})
            info = r.get('result') or {}
            print('poll', k, info.get('available_version'), info.get('installed_version'), flush=True)
            if str(info.get('available_version') or '').lstrip('v') == TARGET:
                break
            await asyncio.sleep(10)
        await call(ws, 200, "marketplace/repository/install", {"repository": REPO})
        for k in range(40):
            r = await call(ws, 300 + k, "marketplace/repository/info", {"repository_id": REPO})
            iv = (r.get('result') or {}).get('installed_version')
            print('installed?', iv, flush=True)
            if str(iv or '').lstrip('v') == TARGET:
                print('INSTALLED', flush=True)
                return
            await asyncio.sleep(10)
        print('TIMEOUT', flush=True)

asyncio.run(main())
