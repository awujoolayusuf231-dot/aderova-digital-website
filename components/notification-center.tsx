import Link from "next/link";
import { markAllNotificationsRead, markNotificationRead } from "@/app/notifications/actions";

type Notification = { id:string; type:string; title:string; body:string; href:string; read_at:string|null; created_at:string };
export function NotificationCenter({ notifications, compact=false }: { notifications:Notification[]; compact?:boolean }) {
  const unread = notifications.filter(item=>!item.read_at).length;
  return <section className={compact?"notification-center notification-center-compact":"notification-center"} aria-label="Notifications">
    <div className="notification-center-heading"><div><span className="notification-center-kicker">UPDATES</span><strong>Notifications {unread>0&&<i>{unread}</i>}</strong></div>{unread>0&&<form action={markAllNotificationsRead}><button type="submit">Mark all read</button></form>}</div>
    {notifications.length===0?<p className="notification-center-empty">You’re all caught up. New messages and project updates will appear here.</p>:<ul>{notifications.map(item=><li key={item.id} className={item.read_at?"is-read":"is-unread"}><span className={"notification-dot notification-"+item.type}/><div className="notification-center-item"><Link href={item.href||"/portal"}>{item.title}</Link><p>{item.body}</p><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString("en",{dateStyle:"medium",timeStyle:"short"})}</time></div>{!item.read_at&&<form action={markNotificationRead}><input type="hidden" name="notificationId" value={item.id}/><button type="submit" aria-label="Mark notification as read">Mark read</button></form>}</li>)}</ul>}
  </section>;
}
