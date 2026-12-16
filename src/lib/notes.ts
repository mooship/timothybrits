import { getCollection } from "astro:content";
import { getPostSlug } from "./blog";
import { toPlainText } from "./markdown";

const TITLE_LENGTH = 70;
const DESCRIPTION_LENGTH = 160;

/**
The note fields the titles and descriptions read, so tests can pass a plain fake.
*/
interface NoteText {
  body?: string;
  data: { title?: string };
}

/**
Builds the absolute URL for a note from a site origin and its collection id.
*/
export function getNoteUrl(siteUrl: string, id: string): string {
  return `${siteUrl}/notes/${getPostSlug(id)}`;
}

/**
Shortens `text` to at most `max` characters and adds an ellipsis. It ends at
the last clause (a comma, semicolon or colon) when one falls in the second
half, otherwise at the last space; a single word longer than `max` is cut
where it stands.
*/
export function excerpt(text: string, max: number): string {
  if (text.length <= max) return text;
  const clause = Math.max(
    ...[",", ";", ":"].map((mark) => text.lastIndexOf(`${mark} `, max - 1))
  );
  if (clause > max / 2) return `${text.slice(0, clause)}…`;
  const space = text.lastIndexOf(" ", max);
  const cut = space > 0 ? text.slice(0, space) : text.slice(0, max);
  return `${cut.replace(/[,;:]$/, "")}…`;
}

/**
A note's title: its own when it has one, otherwise its first sentence
without the full stop, shortened when the sentence runs long. Feeds, the
page title and the reply subject all use it.
*/
export function getNoteTitle(note: NoteText): string {
  if (note.data.title) return note.data.title;
  const first = toPlainText(note.body).split(/(?<=[.!?])\s/)[0];
  if (!first) return "Note";
  return first.length <= TITLE_LENGTH
    ? first.replace(/\.$/, "")
    : excerpt(first, TITLE_LENGTH);
}

/**
A note's opening words as plain text, for its meta description and feed summary.
*/
export function getNoteDescription(note: NoteText): string {
  return excerpt(toPlainText(note.body), DESCRIPTION_LENGTH);
}

/**
Returns all non-draft notes, newest `pubDate` first. Notes from the same day
sort by file name, latest first, so a date-prefixed name sets their order.
*/
export async function getNotes() {
  const notes = await getCollection("notes", ({ data }) => !data.draft);
  return notes.toSorted(
    (a, b) =>
      b.data.pubDate.valueOf() - a.data.pubDate.valueOf() ||
      b.id.localeCompare(a.id)
  );
}
