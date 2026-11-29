# Clinic Appointment Management System

## Setup (XAMPP, Windows)
1. Start **Apache** and **MySQL** in the XAMPP Control Panel.
2. Open http://localhost/phpmyadmin, go to the **SQL** tab, paste `database/schema.sql`, and run it.
3. Copy the `clinic-api` folder into `C:\xampp\htdocs\`.
4. In `clinic-frontend`, run:
   npm install
   npm run dev
5. Open the URL Vite prints (usually http://localhost:5173).

If your MySQL root user has a password, change it in `clinic-api/bootstrap.php`.
