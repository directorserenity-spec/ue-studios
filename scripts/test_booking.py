"""Run after npm run release. Delivers only to a local capture file, never to the network."""
import email, email.policy, json, os, socket, subprocess, tempfile, time
from pathlib import Path
from urllib import request, error, parse

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as work:
    box = Path(work) / 'received'
    capture = Path(work) / 'sendmail'
    capture.write_text('#!/bin/sh\ncat > "$UE_MAIL_TEST/received"\ntest ! -f "$UE_MAIL_TEST/fail"\n')
    capture.chmod(0o700)
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        host = '127.0.0.1:' + str(sock.getsockname()[1])
    url = 'http://' + host + '/booking.php'
    server = subprocess.Popen(['php','-d','sendmail_path='+str(capture),'-d','sys_temp_dir='+work,
        '-S',host,'-t',str(root/'dist')], env={**os.environ,'UE_MAIL_TEST':work}, stderr=subprocess.DEVNULL)
    try:
        for attempt in range(75):
            try:
                request.urlopen(url,timeout=1)
            except error.HTTPError as ex:
                assert ex.code == 405, ex.code
                break
            except error.URLError:
                time.sleep(.04)
            else:
                raise AssertionError('The endpoint should reject GET')
        data = dict(name='Δοκιμή',email='test@example.com',format='podcast-studio',lang='en',
                    date='2099-12-30',time='15:00',plan='edited',look='lounge',clips=3,notes='Запись подкаста')
        def check(status, origin='https://uestudios.com.cy', native=False, **fields):
            box.unlink(missing_ok=True)
            req = request.Request(url,parse.urlencode({**data,**fields}).encode(),
                {'Origin':origin,'Accept':'text/html' if native else 'application/json'})
            try:
                response=request.urlopen(req,timeout=5)
            except error.HTTPError as ex:
                response=ex
            body=response.read().decode()
            assert response.status == status, (fields, response.status, body)
            if native:
                assert '<html lang="ru">' in body and 'Заявка отправлена' in body
            else:
                assert json.loads(body)['ok'] == (status == 200)
            if status == 200:
                msg=email.message_from_bytes(box.read_bytes(),policy=email.policy.default)
                assert msg['To']=='admin@uestudios.com.cy' and msg['Reply-To']=='test@example.com'
                assert msg['From'].addresses[0].addr_spec=='admin@uestudios.com.cy'
                assert 'Δοκιμή' in msg.get_content() and 'Запись подкаста' in msg.get_content()
                assert fields.get('lang','en').upper() in msg['Subject']
                return msg.get_content()
            if status != 503:
                assert not box.exists()
        check(422,email='bad')
        check(422,email='test@example.com\nCc: test@example.com')
        check(422,name='   ')
        check(422,date='2000-05-04')
        check(422,date='2099-02-31')
        check(422,time='27:30')
        check(422,clips=-1)
        check(422,format='house',notes='')
        check(400,website='spam')
        check(403,origin='https://other.invalid')
        msg=check(200, price=0, to='other@example.com')
        assert 'EUR 330' in msg and '2099-12-30' in msg and '15:00' in msg
        assert 'By quotation' in check(200,lang='el',format='dj-set-recording',date='',time='')
        assert 'EUR 195' in check(200,lang='ru',native=True,plan='live',clips=0)
        assert 'Guest idea' in check(200,format='house')
        (Path(work)/'fail').touch()
        check(503)
        (Path(work)/'fail').unlink()
        for i in range(3):check(200)
        check(429)
        print('Booking checks passed, including captured email, multilingual text, quote, date, limits and failure handling.')
    finally:
        server.terminate()
        server.wait()
