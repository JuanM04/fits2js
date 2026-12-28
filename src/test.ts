import { BITPIX, FITS } from "."

/**
 * Formats a FITS header card (or sequence of cards) for a string value.
 * Strictly follows the "Equal-Length Rule" for splitting strings and comments.
 *
 * @param keyword - The keyword (max 8 chars, allowed chars: A-Z0-9_-).
 * @param value - The string value.
 * @param comment - Optional comment.
 * @returns An array of 80-character strings representing the FITS card(s).
 */
export function formatFitsCard(keyword: string, value: string, comment?: string): string[] {
  // 1. Sanitize Inputs
  // FITS requires single quotes to be escaped as two single quotes
  const escapedValue = value.replace(/'/g, "''")
  const safeComment = comment ? comment.trim() : ""

  // 2. Formatting Constants
  const ROW_MAX = 80
  const KEY_PADDED = keyword.trim().toUpperCase().padEnd(8, " ")
  const VAL_IND = "= "
  const CONT_KEY = "CONTINUE  " // "CONTINUE" + 2 spaces (bytes 9, 10)

  // Overhead calculations
  // Card 1: "KEYWORD = '" (11 chars) + ... + "'" (1 char) + " / " (3 chars)
  const HEAD_1 = 11 // "KEYWORD = '"
  const HEAD_C = 11 // "CONTINUE  '"
  const TAIL_QUOTE = 1 // Closing "'"
  const SEP_LEN = 3 // " / "

  // 3. Determine N (Minimum number of cards)
  let N = 1
  let splitValLen = escapedValue.length
  let splitCommLen = safeComment.length

  while (true) {
    // A. Calculate chunk sizes for N cards (Equal-Length Rule)
    // We use Ceil to ensure we don't under-allocate.
    splitValLen = Math.ceil(escapedValue.length / N)
    splitCommLen = Math.ceil(safeComment.length / N)

    // B. Check if these chunk sizes fit into ALL required cards
    let fits = true

    for (let i = 0; i < N; i++) {
      const isFirst = (i === 0)
      const isLast = (i === N - 1)

      // 1. Calculate Overhead
      // Header
      let len = isFirst ? HEAD_1 : HEAD_C

      // Value Content
      // If splitValLen is 0 (empty chunk) on a CONTINUE card, we must use '&'
      // to maintain valid FITS syntax for the comment-only continuation rule.
      const actualValLen = (splitValLen === 0 && !isFirst) ? 1 : splitValLen
      len += actualValLen

      // Ampersand overhead (if string continues to next card)
      if (!isLast) {
        len += 1 // '&'
      }

      // Closing Quote
      len += TAIL_QUOTE

      // Comment
      if (safeComment.length > 0) {
        // If this specific card has no string content but has comment content,
        // we still need the separator.
        len += SEP_LEN
        len += splitCommLen
      }

      if (len > ROW_MAX) {
        fits = false
        break
      }
    }

    if (fits) {
      break
    }
    N++
  }

  // 4. Generate Cards using calculated N and Chunk Sizes
  const cards: string[] = []

  for (let i = 0; i < N; i++) {
    const isFirst = (i === 0)
    const isLast = (i === N - 1)

    // -- Build Prefix --
    let line = isFirst ? `${KEY_PADDED}${VAL_IND}'` : `${CONT_KEY}'`

    // -- Build Value Slice --
    // Extract the chunk for this card
    let valSlice = escapedValue.substring(i * splitValLen, (i + 1) * splitValLen)

    // Handle "Comment way larger than string" case:
    // If we ran out of string value but still have cards (due to comment length),
    // we use '&' as the value to satisfy syntax.
    if (!isFirst && valSlice.length === 0 && safeComment.length > 0) {
      valSlice = "&"
    }

    line += valSlice

    // Add continuation ampersand if not last
    if (!isLast) {
      line += "&"
    }

    // Close Quote
    line += "'"

    // -- Build Comment Slice --
    if (safeComment.length > 0) {
      const commSlice = safeComment.substring(i * splitCommLen, (i + 1) * splitCommLen)

      // Byte 32 Alignment Rule:
      // "If the string is too short, always start the comment at the byte 32"
      // This usually applies to the first card, or if we have space.
      // Byte 32 is index 31. The '/' of the separator starts the comment section.
      // So we want line.length to be 31 before adding separator.
      const currentLen = line.length
      if (currentLen < 31) {
        const pad = 31 - currentLen
        line += "".padEnd(pad, " ")
      }

      line += ` / ${commSlice}`
    }

    // Pad final card to 80 chars
    cards.push(line.padEnd(ROW_MAX, " "))
  }

  return cards
}

const fits = FITS.fromDataArray([1, 2, 3, 4, 5, 6], BITPIX.FLOAT32, [6])
fits.header.insert("ORIGIN", "NOAO-IRAF FITS Image Kernel July 2003", "FITS file originator")
fits.header.insert("DATE", "2025-02-18T18:17:44", "Date FITS file was generated")
fits.header.insert("IRAF-TLM", "2025-02-20T20:48:40", "Time of last modification")
fits.header.insert("OBJECT", "Zet Vir", "Name of the object observed")
fits.header.prettyPrint()
