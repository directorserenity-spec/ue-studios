<?php
declare(strict_types=1);
// Only build.mjs supplies this catalogue. No addresses or prices come from the browser.
const STUDIO = 'admin@uestudios.com.cy';
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'none'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'");
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    exit;
}
$catalog = json_decode(<<<'CATALOG'
@@CATALOG@@
CATALOG
, true, 32, JSON_THROW_ON_ERROR);
$lang = in_array($_POST['lang'] ?? '', ['en','el','ru'], true) ? $_POST['lang'] : 'en';

function finish(int $status, string $key = 'failed'): void {
    global $catalog, $lang;
    http_response_code($status);
    if (strpos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => $status === 200]);
    } else {
        $message = htmlspecialchars($catalog['messages'][$lang][$key], ENT_QUOTES, 'UTF-8');
        $back = ($lang === 'en' ? '' : '/'.$lang).'/contact/';
        header('Content-Type: text/html; charset=utf-8');
        echo '<!doctype html><html lang="'.$lang.'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>UE Studios</title>';
        echo '<link rel="stylesheet" href="/assets/style.css"><main class="wrap section"><a class="textlink" href="'.$back.'">← UE Studios</a>';
        echo '<p class="lead">'.$message.'</p><a class="textlink" href="mailto:'.STUDIO.'">'.STUDIO.'</a></main></html>';
    }
    exit;
}
function field(string $key, int $max, bool $multiline = false): string {
    $value = $_POST[$key] ?? '';
    if (!is_string($value) || strlen($value) > $max * 4 || !preg_match('//u', $value)
        || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $value)
        || (!$multiline && preg_match('/[\r\n]/', $value))) {
        finish(422, 'invalid');
    }
    $value = trim(str_replace(["\r\n","\r"], "\n", $value));
    if (preg_match_all('/./us', $value) > $max) finish(422, 'invalid');
    return $value;
}
if (isset($_SERVER['HTTP_ORIGIN']) && !in_array($_SERVER['HTTP_ORIGIN'], ['https://uestudios.com.cy','https://www.uestudios.com.cy'], true)) finish(403);
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 24576 || ($_POST['website'] ?? '') !== '') finish(400);
$name = field('name', 100);
$email = field('email', 254);
$format = field('format', 50);
$notes = field('notes', 1200, true);
if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || !isset($catalog['formats'][$format])) finish(422, 'invalid');
$service = $catalog['formats'][$format];
$guest = $format === 'house';
$details = [
    'Name' => $name, 'Email' => $email, 'Language' => strtoupper($lang),
    'Session' => $service['name']
];
if ($guest) {
    if ($notes === '') finish(422, 'guestHint');
} else {
    $plan = $service['plan'] === 'custom' ? 'custom' : field('plan', 30);
    $look = field('look', 30);
    $clips = field('clips', 1);
    $date = field('date', 10);
    $time = field('time', 5);
    $zone = new DateTimeZone('Asia/Nicosia');
    $day = DateTimeImmutable::createFromFormat('!Y-m-d', $date, $zone);
    if (!isset($catalog['plans'][$plan], $catalog['looks'][$look])
        || !preg_match('/^[0-3]$/D', $clips)
        || ($date !== '' && (!$day || $day->format('Y-m-d') !== $date || $day < new DateTimeImmutable('today', $zone)))
        || ($time !== '' && !preg_match('/^([01][0-9]|2[0-3]):[0-5][0-9]$/D', $time))) {
        finish(422, 'invalid');
    }
    $package = $catalog['plans'][$plan];
    $details += [
        'Preferred date' => $date ?: 'Flexible',
        'Cyprus time' => $time ?: 'Flexible',
        'Production' => $package['name'],
        'Set' => $catalog['looks'][$look],
        'Project' => field('show', 80) ?: 'Untitled',
        'Edited clips' => $clips,
        'Estimate before applicable VAT' => $package['price'] === null ? 'By quotation' : 'EUR '.($package['price'] + 35 * (int)$clips)
    ];
}

// Bound traffic without retaining names, emails, notes or raw IPs in the rate limiter.
$now = time();
$dir = sys_get_temp_dir();
$bucket = hash('sha256', __DIR__ . '|ue-studio|' . ($_SERVER['REMOTE_ADDR'] ?? ''));
$counter = @fopen($dir.'/ue-requests-'.$bucket, 'c+');
if (!$counter || !flock($counter, LOCK_EX)) finish(503);
$times = json_decode(stream_get_contents($counter), true);
$times = array_values(array_filter(is_array($times) ? $times : [], static function ($t) use ($now) {return $t > $now - 600;}));
if (count($times) >= 8) finish(429);
$times[] = $now;
rewind($counter);
ftruncate($counter, 0);
fwrite($counter, json_encode($times));
fclose($counter);

$subject = 'UE Studios | '.($guest ? 'Guest suggestion' : 'Booking request').' | '.strtoupper($lang).' | '.strtoupper(bin2hex(random_bytes(3)));
$body = $guest ? "The Barber's Chair\n\n" : "Please confirm the date and price with the customer. No slot has been reserved.\n\n";
foreach ($details as $key => $value) $body .= $key.': '.$value."\n";
$body .= "\n".($guest ? 'Guest idea' : 'Notes').":\n".($notes !== '' ? $notes : '-');
$headers = [
    'From' => 'UE Studios <'.STUDIO.'>',
    'Reply-To' => $email,
    'MIME-Version' => '1.0',
    'Content-Type' => 'text/plain; charset=UTF-8',
    'Content-Transfer-Encoding' => 'base64'
];
if (!function_exists('mail') || !@mail(STUDIO, $subject, chunk_split(base64_encode($body)), $headers)) finish(503);
finish(200, $guest ? 'guestSent' : 'sent');
