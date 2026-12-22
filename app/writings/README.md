# Adding a writing

Writings are static entries in `data/writings.ts`. They are intentionally separate from Substack.

1. Add the essay's `slug`, `title`, `description`, `author`, ISO `date`, and `content` blocks to the `writings` array.
2. Use `heading`, `paragraph`, and `image` blocks. Paragraphs accept text and inline link parts; images require a descriptive `alt` and may include a `caption`.
3. Put essay images in `public/writings/` and reference them with a path such as `/writings/essay-photo.jpg`.
4. Add the same image metadata to the optional index `image` field when the essay should have a cover image.

The index stays empty until a complete essay is ready, so there is no placeholder publication to remove.
