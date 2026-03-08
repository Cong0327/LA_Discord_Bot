import { Collection } from "discord.js";
import type { SlashCommand } from "./command";

declare module "discord.js" {
  interface Client {
    commands: Collection<string, SlashCommand>;
  }
}
