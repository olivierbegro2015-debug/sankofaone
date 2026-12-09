# build
- termPacks.ts: in the browser bundle, pure term modules (only addTranslations, no exports) are emptied and served as one hashed pack per language (loaded in <head> for non-French pages, ensureTermPack on switch); server bundle unchanged. Why: visitors download only their language. New translation files must stay pure to benefit.
