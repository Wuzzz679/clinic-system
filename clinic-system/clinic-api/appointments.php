<?php

require __DIR__ . '/bootstrap.php';

$userId = require_login();
$role   = $_SESSION['role'] ?? 'patient'; // Get the role from the session
$method = $_SERVER['REQUEST_METHOD'];
$id     = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);

// Validates and sanitizes the fields shared by create and update.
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

    return [$doctorId, $date, $time, $reason];
}

try {
    switch ($method) {
        case 'GET':   // READ
            if ($role === 'doctor') {
                // Doctor View: Fetch all appointments for this doctor, including the patient's name
                $stmt = db()->prepare(
                    'SELECT a.id, a.doctor_id, u.full_name AS patient_name,
                            a.appointment_date, TIME_FORMAT(a.appointment_time, "%H:%i") AS appointment_time,
                            a.reason, a.status
                     FROM appointments a JOIN users u ON u.id = a.user_id
                     WHERE a.doctor_id = ? ORDER BY a.appointment_date, a.appointment_time'
                );
                $stmt->execute([$userId]);
            } else {
                // Patient View: Fetch only their own appointments, including the doctor's name
                $stmt = db()->prepare(
                    'SELECT a.id, a.doctor_id, d.full_name AS doctor_name, d.specialty,
                            a.appointment_date, TIME_FORMAT(a.appointment_time, "%H:%i") AS appointment_time,
                            a.reason, a.status
                     FROM appointments a JOIN doctors d ON d.id = a.doctor_id
                     WHERE a.user_id = ? ORDER BY a.appointment_date, a.appointment_time'
                );
                $stmt->execute([$userId]);
            }
            respond(['appointments' => $stmt->fetchAll()]);

        case 'POST':  // CREATE
            // Only patients can book appointments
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
                // Doctor View: Doctors only update the status (Completed / Cancelled)
                $status = (string) ($in['status'] ?? 'Scheduled');
                if (!in_array($status, ['Scheduled', 'Completed', 'Cancelled'], true)) {
                    respond(['error' => 'Invalid status.'], 422);
                }
                $stmt = db()->prepare('UPDATE appointments SET status = ? WHERE id = ? AND doctor_id = ?');
                $stmt->execute([$status, $id, $userId]);
                respond(['message' => "Appointment marked as $status."]);
            } else {
                // Patient View: Patients update the full appointment details
                [$doctorId, $date, $time, $reason] = validated_fields($in);
                $status = (string) ($in['status'] ?? 'Scheduled');
                if (!in_array($status, ['Scheduled', 'Completed', 'Cancelled'], true)) {
                    respond(['error' => 'Invalid status.'], 422);
                }
                $stmt = db()->prepare(
                    'UPDATE appointments SET doctor_id = ?, appointment_date = ?, appointment_time = ?, reason = ?, status = ?
                     WHERE id = ? AND user_id = ?'
                );
                $stmt->execute([$doctorId, $date, $time, $reason, $status, $id, $userId]);
                respond(['message' => 'Appointment updated.']);
            }

        case 'DELETE': // DELETE
            if (!$id) respond(['error' => 'Missing appointment id.'], 422);
            
            if ($role === 'doctor') {
                $stmt = db()->prepare('DELETE FROM appointments WHERE id = ? AND doctor_id = ?');
            } else {
                $stmt = db()->prepare('DELETE FROM appointments WHERE id = ? AND user_id = ?');
            }
            
            $stmt->execute([$id, $userId]);
            if ($stmt->rowCount() === 0) respond(['error' => 'Appointment not found.'], 404);
            respond(['message' => 'Appointment deleted.']);

        default:
            respond(['error' => 'Method not allowed.'], 405);
    }
} catch (PDOException $e) {
    // 23000 = duplicate key: this doctor already has that date and time booked.
    if ($e->getCode() === '23000') respond(['error' => 'That time slot is already taken. Pick another.'], 409);
    throw $e;
}