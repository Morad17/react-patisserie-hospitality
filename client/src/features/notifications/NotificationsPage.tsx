import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { api } from "../../lib/api";
import styles from "./NotificationsPage.module.scss";
import { useNotifications } from "./useNotifications";
import { Spinner } from "../../components/Spinner";

const dateFormat = new Intl.DateTimeFormat("en-AU", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const { data: notifications, isPending, error } = useNotifications();

  const markAsRead = useMutation({
    mutationFn: (id: string) =>
      api<void>(`/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  if (isPending) return <Spinner label="Loading notifications..." />;
  if (error) return <p role="alert">{error.message}</p>;

  return (
    <>
      <h1 className={styles.title}>Notifications</h1>

      {notifications.length === 0 ? (
        <p>You have no notifications.</p>
      ) : (
        <ul className={styles.list}>
          {notifications.map((notification) => (
            <li
              key={notification.id}
              className={notification.readAt ? undefined : styles.unread}
            >
              <div>
                <p className={styles.message}>
                  {!notification.readAt && (
                    <span className={styles.srOnly}>Unread: </span>
                  )}
                  {notification.message}
                </p>
                <time dateTime={notification.createdAt} className={styles.time}>
                  {dateFormat.format(new Date(notification.createdAt))}
                </time>
              </div>

              <div className={styles.actions}>
                {notification.link && (
                  <Link
                    to={notification.link}
                    onClick={() => markAsRead.mutate(notification.id)}
                  >
                    View
                  </Link>
                )}
                {!notification.readAt && (
                  <button
                    type="button"
                    onClick={() => markAsRead.mutate(notification.id)}
                  >
                    Mark as read
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
