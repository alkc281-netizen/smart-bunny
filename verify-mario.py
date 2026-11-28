"""Exercise private Mario grants through a real HTTP server and isolated database."""
import http.cookiejar
import importlib.util
import json
import sqlite3
import tempfile
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path
from uuid import uuid4
from unittest.mock import patch

ROOT = Path(__file__).parent
spec = importlib.util.spec_from_file_location("bunny", ROOT / "tool/bunny-server.py")
bunny = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bunny)


class Quiet(bunny.BunnyHandler):
    def log_message(self, *_args):
        pass


with tempfile.TemporaryDirectory(prefix="bunny-mario-") as directory:
    database = Path(directory) / "progress.sqlite"
    bunny.initialize_database(database)
    server = bunny.ThreadingHTTPServer(("127.0.0.1", 0), partial(
        Quiet, database=database, directory=ROOT, allowed_hosts=set()))
    server.RequestHandlerClass.keywords["allowed_hosts"] = {f"127.0.0.1:{server.server_port}"}
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()

    def client():
        return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def request(browser, path, data=None):
        body = None if data is None else json.dumps(data).encode()
        req = urllib.request.Request(f"http://127.0.0.1:{server.server_port}/api/{path}?rewards=catalog-v1", body,
                                     {"Content-Type": "application/json"})
        try:
            response = browser.open(req)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            return response.code, json.loads(response.read())

    anonymous, parent, child, other, second = [client() for _ in range(5)]
    try:
        assert request(anonymous, "mario")[0] == 401
        code = database.with_suffix(".setup-code").read_text().strip()
        assert request(parent, "auth/setup", dict(code=code, name="Родитель", avatar="⭐", login="parent", password="Parent-test-123"))[0] == 200
        for name in ("child", "other"):
            assert request(parent, "auth/accounts", dict(name=name, avatar="🐰", login=name, password="Child-test-123"))[0] == 200
        children = request(parent, "players")[1]
        child_id = next(item["id"] for item in children if item["login"] == "child")
        for browser, login in ((child, "child"), (other, "other"), (second, "child")):
            assert request(browser, "auth/login", dict(login=login, password="Child-test-123"))[0] == 200
        assert request(child, "mario", dict(action="start", admin=True, unlimited=True))[0] == 403
        admin = request(parent, "mario", dict(action="start"))[1]
        assert admin["admin"] and admin["expires"] is None and admin["tickets"] == 0
        assert request(child, "mario", dict(action="heartbeat", id=admin["id"]))[0] == 403

        evidence = []
        for i in range(30):
            subject = ('math', 'world', 'english')[i % 3]
            keys = [k for k, v in bunny.MARIO_SCHOOL_TOPICS.items() if v == [subject, 4]][:2]
            evidence.append(dict(subject=subject, grade=4, topic=keys[(i // 3) % 2], correct=i < 26))
        event = dict(kind="round", id=str(uuid4()), score=26, total=30,
                     topics=list({item['topic'] for item in evidence}), review=False, marioMission=evidence)
        path = "players/" + child_id
        bonus = dict(kind='round',id=str(uuid4()),score=44,total=50,topics=['add'],review=False)
        assert request(child,path,bonus)[1]['marioReward']==dict(minutes=5,unlock=False)
        assert request(child,path,bonus)[1]['marioReward']==dict(minutes=5,unlock=False)
        assert request(child,'mario')[1]['bonusSeconds']==300
        availability = request(child,'mario')[1]
        assert availability['canPlay'] and availability['availableSeconds']==300
        bonus_launch = request(child,'mario',dict(action='start'))[1]
        assert 299 <= bonus_launch['remaining'] <= 300 and bonus_launch['bonusSeconds']==0
        assert request(child, path, event)[0] == 200
        assert request(child, path, event)[0] == 200
        assert request(child, "mario")[1]["tickets"] == 1
        before = request(child, path)[1]
        with ThreadPoolExecutor(max_workers=2) as pool:
            starts = list(pool.map(lambda _: request(child, "mario", dict(action="start")), range(2)))
        assert all(status == 200 for status, _ in starts)
        first, retry = [result for _, result in starts]
        assert first["id"] == retry["id"] and first["expires"] == retry["expires"]
        assert not first["admin"] and 899 <= first["remaining"] <= 900 and first["tickets"] == 0
        assert request(child, path)[1] == before, "Playing must not alter school progress or sticker layout"
        assert request(other, "mario", dict(action="start"))[0] == 403
        assert request(other, "mario", dict(action="heartbeat", id=first["id"]))[0] == 403
        assert request(child, "mario", dict(action="heartbeat", id="forged"))[0] == 403
        assert request(child, path, event)[0] == 200
        assert request(child, "mario")[1]["tickets"] == 0
        invalid = dict(event, id=str(uuid4()), total=9)
        assert request(child, path, invalid)[0] == 400
        assert request(child, "mario")[1]["tickets"] == 0

        transferred = request(second, "mario", dict(action="start"))[1]
        assert transferred["id"] != first["id"] and transferred["expires"] == first["expires"]
        assert request(child, "mario", dict(action="heartbeat", id=first["id"]))[0] == 403
        assert request(second, "mario", dict(action="heartbeat", id=transferred["id"]))[0] == 200
        # A native pause freezes the earned budget on the server, even past the old deadline.
        base = time.time()
        with patch.object(bunny.time, 'time', return_value=base + 90):
            paused = request(second, "mario", dict(action="pause", id=transferred['id']))[1]
            assert paused['paused'] and paused['expires'] is None and 808 <= paused['remaining'] <= 811
            held = paused['remaining']
        with patch.object(bunny.time, 'time', return_value=base + 3690):
            bunny.initialize_database(database)  # Restart/migration preserves a paused session.
            for action in ('heartbeat', 'pause', 'pause'):
                again = request(second, "mario", dict(action=action, id=transferred['id']))[1]
                assert again['paused'] and again['remaining'] == held
            assert request(second, "mario")[1]['remaining'] == held
            assert request(other, "mario", dict(action="resume", id=transferred['id']))[0] == 403
            assert request(second, "mario", dict(action="resume", id='forged'))[0] == 403
            # Transfer while paused preserves the budget and revokes the previous holder.
            moved = request(child, "mario", dict(action="start"))[1]
            assert moved['id'] != transferred['id'] and moved['paused'] and moved['remaining'] == held
            assert request(second, "mario", dict(action="resume", id=transferred['id']))[0] == 403
            moved = request(second, "mario", dict(action="start"))[1]
            transferred = moved
            assert moved['paused'] and moved['remaining'] == held
            resumed = request(second, "mario", dict(action="resume", id=moved['id']))[1]
            assert not resumed['paused'] and resumed['remaining'] == held
            assert request(second, "mario", dict(action="resume", id=moved['id']))[1]['expires'] == resumed['expires']
        with patch.object(bunny.time, 'time', return_value=base + 3720):
            running = request(second, "mario", dict(action="heartbeat", id=transferred['id']))[1]
            assert abs(running['remaining'] - (held-30)) < .001
            assert request(second, "mario", dict(action="resume", id=transferred['id']))[1]['remaining'] == running['remaining']
        assert request(second, path)[1] == before, 'Pause/resume cannot alter school progress or stickers'
        assert request(second, "mario")[1]['tickets'] == 0, 'Pause/resume never mints a new ticket'
        with sqlite3.connect(database) as db:
            db.execute("UPDATE mario_sessions SET expires=? WHERE player=?", (time.time()-1, child_id))
        assert request(second, "mario", dict(action="heartbeat", id=transferred["id"]))[0] == 403
        assert not request(second, "mario")[1]["canResume"]
        assert request(second, "mario", dict(action="start"))[0] == 403
        next_round = dict(event, id=str(uuid4()))
        assert request(second, path, next_round)[0] == 200
        next_play = request(second, "mario", dict(action="start"))[1]
        assert next_play["id"] != transferred["id"] and next_play["remaining"] > 599
        paused = request(second, 'mario', dict(action='pause', id=next_play['id']))[1]
        held = paused['remaining']
        extra = dict(bonus, id=str(uuid4()))
        assert request(second, path, extra)[0] == 200
        extended = request(second, 'mario', dict(action='start'))[1]
        assert extended['paused'] and extended['id'] == next_play['id']
        assert extended['remaining'] == held + 300 and extended['bonusSeconds'] == 0
        assert request(second, 'mario', dict(action='start'))[1]['remaining'] == extended['remaining']
        assert request(second, path, extra)[1]['marioReward'] == dict(minutes=5, unlock=False)
        assert request(second, 'mario')[1]['bonusSeconds'] == 0
        # Retained tickets are still usable under the new rules, without retroactive awards.
        with sqlite3.connect(database) as db:
            other_id = next(item['id'] for item in children if item['login'] == 'other')
            db.execute('INSERT INTO mario_tickets (player,round,created) VALUES (?,?,?)', (other_id, str(uuid4()), time.time()))
        assert request(other, 'mario', dict(action='start'))[1]['remaining'] > 599
        # The photographed 24-minute ordinary-training balance is spendable on its own.
        assert request(parent, 'auth/accounts', dict(name='bonusonly',avatar='🐰',login='bonusonly',password='Child-test-123'))[0]==200
        bonus_id=next(p['id'] for p in request(parent,'players')[1] if p['login']=='bonusonly')
        independent=client();assert request(independent,'auth/login',dict(login='bonusonly',password='Child-test-123'))[0]==200
        with sqlite3.connect(database) as db:db.execute('INSERT INTO mario_bonus VALUES (?,1440)',(bonus_id,))
        available=request(independent,'mario')[1]
        assert available['tickets']==0 and available['availableSeconds']==1440 and available['canPlay']
        with ThreadPoolExecutor(max_workers=2) as pool:
            launches=list(pool.map(lambda _:request(independent,'mario',dict(action='start')),range(2)))
        assert all(code==200 for code,_ in launches)
        one,two=[r for _,r in launches]
        assert one['id']==two['id'] and one['expires']==two['expires']
        assert 1439 <= one['remaining'] <= 1440 and one['bonusSeconds']==0
        pause=request(independent,'mario',dict(action='pause',id=one['id']))[1]
        held=pause['remaining']
        # All existing rewards and a new bonus form one balance, including while paused.
        with sqlite3.connect(database) as db:
            db.execute('INSERT INTO mario_tickets (player,round,created,seconds) VALUES (?,?,?,120)',(bonus_id,str(uuid4()),time.time()))
            db.execute('INSERT INTO mario_tickets (player,round,created,seconds) VALUES (?,?,?,180)',(bonus_id,str(uuid4()),time.time()))
            db.execute('UPDATE mario_bonus SET seconds=60 WHERE player=?',(bonus_id,))
        extended=request(independent,'mario',dict(action='start'))[1]
        assert extended['paused'] and extended['remaining']==held+360 and extended['tickets']==0 and extended['bonusSeconds']==0
        assert request(independent,'mario',dict(action='start'))[1]['remaining']==held+360
        assert request(independent,'mario')[1]['availableSeconds']==held+360
        assert request(second, "auth/logout", {})[0] == 200
        assert request(second, "mario", dict(action="heartbeat", id=next_play["id"]))[0] == 401
        print("PASS Mario: ordinary-only access including existing 24 minutes; combined ticket/bonus/paused balance, concurrent starts consume once, server pause, transfer, dedup, expiry, admin isolation and unchanged academic progress")
    finally:
        server.shutdown()
        server.server_close()
        worker.join()
