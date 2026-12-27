/* SPDX-License-Identifier: AGPL-3.0-only */
import { createRoomActivity } from "../session";
import { ROOM_CATALOG } from "./catalog";

export const ROOM_ACTIVITIES = ROOM_CATALOG.map((entry) => createRoomActivity(entry));
