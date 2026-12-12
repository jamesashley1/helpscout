import { test } from "node:test";
import assert from "node:assert/strict";
import { crisisSignal } from "../client/js/crisis.js";

test("crisis phrases are caught in English and Spanish, with or without accents", () => {
  for (const s of [
    "Sometimes I want to die", "He hits me when he drinks", "I don't feel safe, I'm not safe at home",
    "Me quiero morir", "Mi pareja me golpea", "Tengo miedo por mi vida", "Sufro violencia doméstica",
    "pienso en hacerme daño", "Pienso en el SUICIDIO",
  ]) assert.ok(crisisSignal(s), s);
});

test("ordinary hardship is not flagged", () => {
  for (const s of [
    "I got laid off and rent is due on the 1st", "Me despidieron y no puedo pagar la luz",
    "My kids need food this week", "I can't afford my medication",
  ]) assert.ok(!crisisSignal(s), s);
});
