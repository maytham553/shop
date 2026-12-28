CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;--> statement-breakpoint
CREATE FUNCTION simple_text(words text) RETURNS text LANGUAGE plpgsql IMMUTABLE STRICT PARALLEL SAFE AS $$
BEGIN
	words := lower(normalize(words, NFKD) COLLATE pg_c_utf8);
	-- Diacritics, the hamza above or below a letter, tatweel and invisible marks
	words := regexp_replace(words, '[\u0300-\u036F\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED\u200B-\u200F\u2060\uFEFF]', '', 'g');
	words := translate(words, 'ٱىیکةپچگڤ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹ء', 'اييكهبجكف01234567890123456789');
	-- 20,000 is 20000
	words := regexp_replace(words, '(?<=[0-9])[,٬،](?=[0-9]{3}(?![0-9]))', '', 'g');
	words := regexp_replace(words, '[^[:alnum:]]+', ' ', 'g');
	-- A space between a number and a letter: 65w is 65 w
	words := regexp_replace(words, '(?<=[0-9])(?=[^0-9 ])|(?<=[^0-9 ])(?=[0-9])', ' ', 'g');
	-- Without "ال", unless one letter would be left, as in "آلة"
	RETURN regexp_replace(' ' || btrim(words), ' ال(?=[^ ]{2})', ' ', 'g');
END;
$$;
