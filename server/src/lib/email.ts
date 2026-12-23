type InviteEmail = {
  to: string;
  name: string;
  link: string;
};

// Not connected to an email service yet, so this returns false and the app
// shows the link for the manager to copy instead.
// To send real emails later, call a service such as Resend here and return true.
export async function sendInviteEmail({
  to,
  name,
}: InviteEmail): Promise<boolean> {
  console.log(
    `[email] Not sent: no email service set up (invite for ${name} <${to}>)`,
  );
  return false;
}
