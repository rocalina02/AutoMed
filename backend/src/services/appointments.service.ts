/**
 * Servicio de Citas/Consultas
 */

import { getDatabase } from "../db/connection";

export interface CreateAppointmentDto {
  patientId: number;
  doctorId?: number;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  place?: string;
  notes?: string;
}

export interface AppointmentResponse {
  id: number;
  patientId: number;
  doctorId?: number;
  patientName?: string | null;
  doctorName?: string | null;
  title: string;
  date: string;
  time?: string;
  place?: string;
  notes?: string;
  createdAt: Date;
}

export interface AppointmentLocationResponse {
  id: number;
  name: string;
  description?: string | null;
}

export class AppointmentsService {
  private readonly appointmentSelect = `
    SELECT
      a.id,
      a.patient_id as patientId,
      a.doctor_id as doctorId,
      patient_user.full_name as patientName,
      COALESCE(doctor_user.full_name, doctor_profile_user.full_name) as doctorName,
      a.title,
      DATE_FORMAT(a.date, '%Y-%m-%d') as date,
      a.time,
      a.place,
      a.notes,
      a.created_at as createdAt
    FROM appointments a
    LEFT JOIN patient_profiles pp ON a.patient_id = pp.id
    LEFT JOIN users patient_user ON pp.user_id = patient_user.id
    LEFT JOIN users doctor_user ON a.doctor_id = doctor_user.id
    LEFT JOIN professional_profiles doctor_profile ON a.doctor_id = doctor_profile.id
    LEFT JOIN users doctor_profile_user ON doctor_profile.user_id = doctor_profile_user.id
  `;

  /**
   * Obtener catálogo de ubicaciones administrables
   */
  async listAppointmentLocations(): Promise<AppointmentLocationResponse[]> {
    const db = getDatabase();

    try {
      const [locations]: any = await db.query(
        `SELECT id, name, description
         FROM appointment_locations
         ORDER BY name ASC`,
      );

      return locations || [];
    } catch (error) {
      console.error("Error getting appointment locations:", error);
      throw error;
    }
  }

  /**
   * Obtener todas las citas de un paciente
   */
  async getAppointmentsByPatient(
    patientId: number,
  ): Promise<AppointmentResponse[]> {
    const db = getDatabase();

    try {
      const [appointments]: any = await db.query(
        `${this.appointmentSelect}
         WHERE a.patient_id = ? 
         ORDER BY a.date DESC`,
        [patientId],
      );

      return appointments;
    } catch (error) {
      console.error("Error getting appointments:", error);
      throw error;
    }
  }

  /**
   * Crear una nueva cita
   */
  async createAppointment(
    dto: CreateAppointmentDto,
  ): Promise<AppointmentResponse> {
    const db = getDatabase();

    try {
      const [result]: any = await db.query(
        `INSERT INTO appointments (patient_id, doctor_id, title, date, time, place, notes, status) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          dto.patientId,
          dto.doctorId || null,
          dto.title,
          dto.date,
          dto.time || null,
          dto.place || null,
          dto.notes || null,
          "scheduled",
        ],
      );

      const appointmentId = result.insertId;

      // Obtener y retornar la cita creada
      const [appointments]: any = await db.query(
        `${this.appointmentSelect}
         WHERE a.id = ?`,
        [appointmentId],
      );

      return appointments[0];
    } catch (error) {
      console.error("Error creating appointment:", error);
      throw error;
    }
  }

  /**
   * Actualizar una cita
   */
  async updateAppointment(
    appointmentId: number,
    dto: Partial<CreateAppointmentDto>,
  ): Promise<AppointmentResponse> {
    const db = getDatabase();

    try {
      const updates: string[] = [];
      const values: any[] = [];

      if (dto.title) {
        updates.push("title = ?");
        values.push(dto.title);
      }
      if (dto.date) {
        updates.push("date = ?");
        values.push(dto.date);
      }
      if (dto.time) {
        updates.push("time = ?");
        values.push(dto.time);
      }
      if (dto.place) {
        updates.push("place = ?");
        values.push(dto.place);
      }
      if (dto.notes) {
        updates.push("notes = ?");
        values.push(dto.notes);
      }

      if (updates.length === 0) {
        throw new Error("No fields to update");
      }

      values.push(appointmentId);

      await db.query(
        `UPDATE appointments SET ${updates.join(", ")} WHERE id = ?`,
        values,
      );

      // Obtener y retornar la cita actualizada
      const [appointments]: any = await db.query(
        `${this.appointmentSelect}
         WHERE a.id = ?`,
        [appointmentId],
      );

      return appointments[0];
    } catch (error) {
      console.error("Error updating appointment:", error);
      throw error;
    }
  }

  /**
   * Obtener todas las citas de un doctor
   */
  async getAppointmentsByDoctor(
    doctorId: number,
  ): Promise<AppointmentResponse[]> {
    const db = getDatabase();

    try {
      const [appointments]: any = await db.query(
        `${this.appointmentSelect}
         LEFT JOIN professional_profiles current_doctor_profile ON current_doctor_profile.user_id = ?
         WHERE a.doctor_id = ? OR a.doctor_id = current_doctor_profile.id
         ORDER BY a.date DESC`,
        [doctorId, doctorId],
      );

      return appointments;
    } catch (error) {
      console.error("Error getting doctor appointments:", error);
      throw error;
    }
  }

  /**
   * Obtener citas de un doctor filtradas por paciente específico
   */
  async getAppointmentsByDoctorAndPatient(
    doctorId: number,
    patientId: number,
  ): Promise<AppointmentResponse[]> {
    const db = getDatabase();

    try {
      const [appointments]: any = await db.query(
        `${this.appointmentSelect}
         LEFT JOIN professional_profiles current_doctor_profile ON current_doctor_profile.user_id = ?
         WHERE (a.doctor_id = ? OR a.doctor_id = current_doctor_profile.id)
           AND a.patient_id = ?
         ORDER BY a.date DESC`,
        [doctorId, doctorId, patientId],
      );

      return appointments;
    } catch (error) {
      console.error("Error getting doctor and patient appointments:", error);
      throw error;
    }
  }

  /**
   * Obtener pacientes únicos que ha atendido un doctor
   */
  async getPatientsByDoctor(doctorId: number): Promise<any[]> {
    const db = getDatabase();

    try {
      const [patients]: any = await db.query(
        `SELECT DISTINCT pp.id, u.full_name as name
         FROM appointments a
         JOIN patient_profiles pp ON a.patient_id = pp.id
         JOIN users u ON pp.user_id = u.id
         LEFT JOIN professional_profiles current_doctor_profile ON current_doctor_profile.user_id = ?
         WHERE a.doctor_id = ? OR a.doctor_id = current_doctor_profile.id
         ORDER BY u.full_name ASC`,
        [doctorId, doctorId],
      );

      return patients || [];
    } catch (error) {
      console.error("Error getting doctor patients:", error);
      throw error;
    }
  }

  /**
   * Obtener todos los pacientes del sistema
   */
  async getAllPatients(): Promise<any[]> {
    const db = getDatabase();

    try {
      const [patients]: any = await db.query(
        `SELECT pp.id, u.full_name as name
         FROM users u
         JOIN patient_profiles pp ON u.id = pp.user_id
         JOIN user_roles ur ON u.id = ur.user_id
         JOIN roles r ON ur.role_id = r.id
         WHERE r.name = 'PACIENTE'
         ORDER BY u.full_name ASC`,
      );

      return patients || [];
    } catch (error) {
      console.error("Error getting all patients:", error);
      throw error;
    }
  }

  /**
   * Eliminar una cita
   */
  async deleteAppointment(appointmentId: number): Promise<void> {
    const db = getDatabase();

    try {
      await db.query("DELETE FROM appointments WHERE id = ?", [appointmentId]);
    } catch (error) {
      console.error("Error deleting appointment:", error);
      throw error;
    }
  }
}
