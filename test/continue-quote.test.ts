import { describe, expect, it } from "vitest"

import { Card } from "../src/card"
import { FITSHeader } from "../src/header"

describe("long strings with single quotes", () => {
  // Next to this comment, 51 characters is the shortest quoted value that does not fit in one card.
  it.each([
    `'${"a".repeat(50)}`,
    `${"a".repeat(50)}'`,
    "Observed by O'Brien with cloudy sky and strong wind all night",
    `${"ab ".repeat(30)}'quoted' text`,
    "'".repeat(100),
  ])("splits %j into CONTINUE cards", (value) => {
    const cards = Card.buildString("OBSNOTES", value, "observer notes")
    expect(cards.length).toBeGreaterThan(1)
    for (const card of cards) expect(card.image).toHaveLength(Card.LENGTH)

    const header = FITSHeader.basic(16, [1])
    header.set("OBSNOTES", value, { comment: "observer notes" })
    expect(header.getValue("OBSNOTES")).toBe(value)
  })
})
