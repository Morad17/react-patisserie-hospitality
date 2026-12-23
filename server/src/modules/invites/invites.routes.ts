import { setPasswordSchema } from "@velvet-cakes/shared";
import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { acceptInvite, findValidInvite } from "./invites.service.js";

export const invitesRouter = Router();

const invalidInvite = { error: "This invite link is invalid or has expired" };

// These routes are public: the person opening the link isn't logged in yet.
// The long random token in the URL is what proves they were invited.
invitesRouter.get("/invites/:token", async (req, res) => {
  const invite = await findValidInvite(req.params.token);

  if (!invite) {
    res.status(404).json(invalidInvite);
    return;
  }

  res.json({ name: invite.user.name, email: invite.user.email });
});

invitesRouter.post(
  "/invites/:token/accept",
  validate(setPasswordSchema),
  async (req, res) => {
    const invite = await findValidInvite(req.params.token);
    const accepted =
      invite &&
      (await acceptInvite(invite.id, invite.user.id, req.body.password));

    if (!accepted) {
      res.status(404).json(invalidInvite);
      return;
    }

    res.status(204).end();
  },
);
