import { createSupabaseServerClient } from "@/lib/supabase/server";
import { saveBookingService, saveBookingAvailability, createBookingBlock, reviewBookingRequest, retryCalendarSync } from "./actions";

export const metadata = { title: "Appointments" };

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default async function AppointmentsPage() {
  const supabase = await createSupabaseServerClient();
  const [{ data, error }, { data: services }, { data: availability }, { data: blocks }, { data: claimsData }] = await Promise.all([
    supabase.from("appointments").select("id,title,starts_at,ends_at,timezone,meeting_url,calendar_event_id,calendar_event_url,calendar_sync_status,calendar_sync_error,notes,status,guest_name,guest_email,guest_phone,booking_request_note,lead:leads(full_name,email,company)").order("starts_at", { ascending: true }).limit(100),
    supabase.from("booking_services").select("id,name,duration_minutes,buffer_minutes,requires_approval,is_active").order("display_order"),
    supabase.from("booking_availability").select("weekday,start_time,end_time,slot_interval_minutes,timezone,is_active").order("weekday"),
    supabase.from("booking_blocks").select("id,starts_at,ends_at,reason").gte("ends_at", new Date().toISOString()).order("starts_at").limit(20),
    supabase.auth.getClaims()
  ]);
  const claims = claimsData?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  const canConfigure = ["owner", "admin"].includes(String(metadata?.role || ""));
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="admin-kicker">MEETINGS & CONSULTATIONS</span><h1>Appointments<span>.</span></h1><p>Manage consultations, online booking services and working hours.</p></div><span className="admin-count">{data?.length ?? 0} records</span></div>

    {canConfigure && <section className="admin-panel" style={{ marginBottom: 24, padding: 24 }}>
      <div style={{ marginBottom: 18 }}><span className="admin-kicker">PUBLIC BOOKING SETUP</span><h2 style={{ fontSize: 20, fontWeight: 800, marginTop: 6 }}>Consultation services</h2><p style={{ color: "var(--admin-muted, #737373)", fontSize: 13, marginTop: 4 }}>Create the consultation options visitors can book at /book.</p></div>
      <div style={{ display: "grid", gap: 12, marginBottom: 20 }}>
        {services?.map((service) => <div key={service.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, border: "1px solid #e5e5e5", borderRadius: 12, padding: 12 }}><div><strong>{service.name}</strong><p style={{ fontSize: 12, color: "#737373" }}>{service.duration_minutes} min · {service.buffer_minutes} min buffer · {service.requires_approval ? "Owner approval" : "Auto-confirm"} · {service.is_active ? "Active" : "Hidden"}</p></div></div>)}
        {!services?.length && <p style={{ fontSize: 13, color: "#737373" }}>No services yet. Add your first consultation service below.</p>}
      </div>
      <form action={saveBookingService} style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
        <input name="name" required minLength={3} maxLength={100} placeholder="Service name" className="admin-input"/>
        <input name="description" maxLength={500} placeholder="Short description (optional)" className="admin-input"/>
        <label style={{ fontSize: 12 }}>Duration (minutes)<input name="durationMinutes" type="number" min="15" max="240" defaultValue="30" required className="admin-input"/></label>
        <label style={{ fontSize: 12 }}>Buffer (minutes)<input name="bufferMinutes" type="number" min="0" max="120" defaultValue="0" required className="admin-input"/></label>
        <label style={{ fontSize: 12 }}>Display order<input name="displayOrder" type="number" min="0" max="1000" defaultValue="0" className="admin-input"/></label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}><input type="checkbox" name="requiresApproval"/> Requires owner approval</label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}><input type="checkbox" name="isActive" defaultChecked/> Active for public booking</label>
        <button type="submit" className="admin-button-primary">Add consultation service</button>
      </form>
    </section>}

    {canConfigure && <section className="admin-panel" style={{ marginBottom: 24, padding: 24 }}>
      <div style={{ marginBottom: 18 }}><span className="admin-kicker">WEEKLY SCHEDULE</span><h2 style={{ fontSize: 20, fontWeight: 800, marginTop: 6 }}>Booking availability</h2><p style={{ color: "#737373", fontSize: 13, marginTop: 4 }}>Save one weekday at a time. Times use the selected IANA timezone.</p></div>
      <div style={{ display: "grid", gap: 8, marginBottom: 18 }}>{availability?.map((day) => <div key={day.weekday} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8, borderBottom: "1px solid #eee", padding: "8px 0", fontSize: 13 }}><strong>{weekdays[day.weekday]}</strong><span>{day.is_active ? `${String(day.start_time).slice(0,5)}–${String(day.end_time).slice(0,5)} · every ${day.slot_interval_minutes} min · ${day.timezone}` : "Unavailable"}</span></div>)}</div>
      <form action={saveBookingAvailability} style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))" }}>
        <label style={{ fontSize: 12 }}>Weekday<select name="weekday" className="admin-input">{weekdays.map((day,index)=><option key={day} value={index}>{day}</option>)}</select></label>
        <label style={{ fontSize: 12 }}>Start time<input name="startTime" type="time" defaultValue="09:00" required className="admin-input"/></label>
        <label style={{ fontSize: 12 }}>End time<input name="endTime" type="time" defaultValue="17:00" required className="admin-input"/></label>
        <label style={{ fontSize: 12 }}>Slot interval<select name="slotIntervalMinutes" defaultValue="30" className="admin-input">{[15,30,45,60,90,120].map((n)=><option key={n} value={n}>{n} minutes</option>)}</select></label>
        <label style={{ fontSize: 12 }}>Timezone<input name="timezone" defaultValue="Africa/Lagos" required maxLength={80} className="admin-input"/></label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}><input type="checkbox" name="isActive" defaultChecked/> Available on this day</label>
        <button type="submit" className="admin-button-primary">Save weekday schedule</button>
      </form>
    </section>}

    {canConfigure && <section className="admin-panel" style={{ marginBottom: 24, padding: 24 }}>
      <div style={{ marginBottom: 14 }}><span className="admin-kicker">TIME OFF</span><h2 style={{ fontSize: 20, fontWeight: 800, marginTop: 6 }}>Block a period</h2><p style={{ color: "#737373", fontSize: 13, marginTop: 4 }}>Prevent visitors from booking during holidays, breaks or unavailable periods.</p></div>
      <form action={createBookingBlock} style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
        <label style={{ fontSize: 12 }}>Starts<input name="startsAt" type="datetime-local" required className="admin-input"/></label>
        <label style={{ fontSize: 12 }}>Ends<input name="endsAt" type="datetime-local" required className="admin-input"/></label>
        <label style={{ fontSize: 12 }}>Timezone<input name="timezone" defaultValue="Africa/Lagos" required maxLength={80} className="admin-input"/></label><label style={{ fontSize: 12 }}>Reason<input name="reason" maxLength={300} placeholder="Optional" className="admin-input"/></label>
        <button type="submit" className="admin-button-primary">Block this period</button>
      </form>
      {!!blocks?.length && <div style={{ marginTop: 16, display: "grid", gap: 8 }}>{blocks.map((block)=><div key={block.id} style={{ fontSize: 12, color: "#737373" }}>{new Date(block.starts_at).toLocaleString()} – {new Date(block.ends_at).toLocaleString()} {block.reason ? `· ${block.reason}` : ""}</div>)}</div>}
    </section>}

    <section className="admin-panel">{error ? <div className="admin-empty"><strong>Appointments could not be loaded.</strong><p>{error.message}</p></div> : data?.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>MEETING</th><th>CLIENT</th><th>START</th><th>END</th><th>STATUS / REVIEW</th><th>LOCATION</th></tr></thead><tbody>{data.map((item)=>{const lead=Array.isArray(item.lead)?item.lead[0]:item.lead;return <tr key={item.id}><td><strong>{item.title}</strong><small>{item.notes || item.booking_request_note || ""}</small></td><td>{item.guest_name || lead?.full_name || "Unlinked client"}<small>{item.guest_email || lead?.email || ""}</small></td><td>{new Date(item.starts_at).toLocaleString()}<small>{item.timezone || "Timezone not specified"}</small></td><td>{item.ends_at ? new Date(item.ends_at).toLocaleTimeString() : "—"}</td><td><span className="admin-status">{item.status}</span>{item.calendar_sync_status === "synced" && item.calendar_event_url ? <small><a href={item.calendar_event_url} target="_blank" rel="noreferrer">Google Calendar event ↗</a></small> : item.status === "confirmed" && item.calendar_sync_status !== "synced" ? <>{item.calendar_sync_status === "failed" && <small title={item.calendar_sync_error || "Calendar sync failed"}>Calendar sync needs attention</small>}{canConfigure && <form action={retryCalendarSync} style={{ marginTop: 6 }}><input type="hidden" name="appointmentId" value={item.id}/><button type="submit" className="admin-button-secondary">Sync calendar</button></form>}</> : null}{canConfigure && item.status === "requested" && <form action={reviewBookingRequest} style={{ display: "grid", gap: 6, marginTop: 8, minWidth: 170 }}><input type="hidden" name="appointmentId" value={item.id}/><input name="meetingUrl" type="url" placeholder="Meeting URL (optional)" className="admin-input"/><div style={{ display: "flex", gap: 6 }}><button name="decision" value="approve" className="admin-button-primary" type="submit">Approve</button><button name="decision" value="decline" className="admin-button-secondary" type="submit">Decline</button></div></form>}</td><td>{item.meeting_url ? <a href={item.meeting_url} target="_blank" rel="noreferrer">Join meeting ↗</a> : "To be confirmed"}</td></tr>})}</tbody></table></div> : <div className="admin-empty"><strong>No appointments scheduled.</strong><p>Confirmed consultations and meeting requests will appear here.</p></div>}</section>
  </div>;
}
