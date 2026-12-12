<?php

require __DIR__ . '/bootstrap.php';

$userId = require_login();
$role   = $_SESSION['role'] ?? 'patient';
$method = $_SERVER['REQUEST_METHOD'];
$id     = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);

function validated_fields(array $in): array {
    $doctorId = filter_var($in['doctor_id'] ?? null, FILTER_VALIDATE_INT);
    $date     = (string) ($in['appointment_date'] ?? '');
    $time     = (string) ($in['appointment_time'] ?? '');
    $reason   = clean($in['reason'] ?? '');

    $d = DateTime::createFromFormat('Y-m-d', $date);
    $t = DateTime::createFromFormat('H:i', $time);

    if (!$doctorId)                                   respond(['error' => 'Choose a doctor.'], 422);
    if (!$d || $d->format('Y-m-d') !== $date)         respond(['error' => 'Enter a valid date.'], 422);
    if ($date < date('Y-m-d'))                        respond(['error' => 'The date cannot be in the past.'], 422);
    if (!$t || $t->format('H:i') !== $time)           respond(['error' => 'Enter a valid time.'], 422);
    if ($time < '08:00' || $time > '17:00')           respond(['error' => 'Clinic hours are 08:00 to 17:00.'], 422);
    if (mb_strlen($reason) < 3 || mb_strlen($reason) > 255) respond(['error' => 'Reason must be 3 to 255 characters.'], 422);

    $check = db()->prepare('SELECT id FROM doctors WHERE id = ?');
    $check->execute([$doctorId]);
    if (!$check->fetch()) respond(['error' => 'That doctor does not exist.'], 422);

    // --- 30-minute gap check ---------------------------------------------
    // Reject if this doctor already has a non-cancelled appointment whose
    // time is within 30 minutes of the requested slot on the same date.
    $clash = db()->prepare(
        'SELECT id, TIME_FORMAT(appointment_time, "%H:%i") AS t
         FROM appointments
         WHERE doctor_id = ?
           AND appointment_date = ?
           AND status <> "Cancelled"
           AND ABS(TIME_TO_SEC(TIMEDIFF(appointment_time, ?))) < 1800'
    );
    $clash->execute([$doctorId, $date, $time]);
    if ($existing = $clash->fetch()) {
        respond([
            'error' => "That time is too close to an existing booking ({$existing['t']}). Please leave at least 30 minutes between appointments."
        ], 409);
    }
    // ---------------------------------------------------------------------

    return [$doctorId, $date, $time, $reason];
}

try {
    switch ($method) {
        case 'GET':   // READ
            if ($role === 'doctor') {
                $stmt = db()->prepare(
                    'SELECT a.id, a.doctor_id, u.full_name AS patient_name,
                            a.appointment_date, TIME_FORMAT(a.appointment_time, "%H:%i") AS appointment_time,
                            a.reason, a.status
                     FROM appointments a JOIN users u ON u.id = a.user_id
                     WHERE a.doctor_id = ? ORDER BY a.appointment_date, a.appointment_time'
                );
                $stmt->execute([$userId]);
            } else {
                // Removed d.specialty from here
                $stmt = db()->prepare(
                    'SELECT a.id, a.doctor_id, d.full_name AS doctor_name,
                            a.appointment_date, TIME_FORMAT(a.appointment_time, "%H:%i") AS appointment_time,
                            a.reason, a.status
                     FROM appointments a JOIN doctors d ON d.id = a.doctor_id
                     WHERE a.user_id = ? ORDER BY a.appointment_date, a.appointment_time'
                );
                $stmt->execute([$userId]);
            }
            respond(['appointments' => $stmt->fetchAll()]);

        case 'POST':  // CREATE
            if ($role !== 'patient') respond(['error' => 'Only patients can book appointments.'], 403);
            
            [$doctorId, $date, $time, $reason] = validated_fields(input());
            $stmt = db()->prepare(
                'INSERT INTO appointments (user_id, doctor_id, appointment_date, appointment_time, reason)
                 VALUES (?, ?, ?, ?, ?)'
            );
            $stmt->execute([$userId, $doctorId, $date, $time, $reason]);
            respond(['message' => 'Appointment booked.', 'id' => (int) db()->lastInsertId()], 201);

        case 'PUT':   // UPDATE
            if (!$id) respond(['error' => 'Missing appointment id.'], 422);
            $in = input();

            if ($role === 'doctor') {
                $status = (string) ($in['status'] ?? 'Scheduled');
                if (!in_array($status, ['Scheduled', 'Completed', 'Cancelled'], true)) {
                    respond(['error' => 'Invalid status.'], 422);
                }
                $stmt = db()->prepare('UPDATE appointments SET status = ? WHERE id = ? AND doctor_id = ?');
                $stmt->execute([$status, $id, $userId]);
                respond(['message' => "Appointment marked as $status."]);
            } else {
                [$doctorId, $date, $time, $reason] = validated_fields($in);
                
                $status = (string) ($in['status'] ?? 'Scheduled');
                if ($status !== 'Cancelled') {
                    $status = 'Scheduled'; 
                }

                $stmt = db()->prepare(
                    'UPDATE appointments SET doctor_id = ?, appointment_date = ?, appointment_time = ?, reason = ?, status = ?
                     WHERE id = ? AND user_id = ?'
                );
                $stmt->execute([$doctorId, $date, $time, $reason, $status, $id, $userId]);
                respond(['message' => $status === 'Cancelled' ? 'Appointment cancelled.' : 'Appointment rescheduled.']);
            }

        case 'DELETE': // DELETE
            if ($role !== 'patient') respond(['error' => 'Doctors cannot delete appointments, only cancel them.'], 403);
            
            if (!$id) respond(['error' => 'Missing appointment id.'], 422);
            
            $stmt = db()->prepare('DELETE FROM appointments WHERE id = ? AND user_id = ?');
            $stmt->execute([$id, $userId]);
            if ($stmt->rowCount() === 0) respond(['error' => 'Appointment not found.'], 404);
            respond(['message' => 'Appointment deleted.']);

        default:
            respond(['error' => 'Method not allowed.'], 405);
    }
} catch (PDOException $e) {
    if ($e->getCode() === '23000') respond(['error' => 'That time slot is already taken. Pick another.'], 409);
    throw $e;
}