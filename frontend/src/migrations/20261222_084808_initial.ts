import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_applications_lang" AS ENUM('ru', 'ky', 'en');
  CREATE TYPE "public"."enum_applications_status" AS ENUM('new', 'in progress', 'done', 'rejected');
  CREATE TYPE "public"."enum_applications_mail_status" AS ENUM('sent', 'failed', 'off');
  CREATE TYPE "public"."enum_news_lang" AS ENUM('ky', 'ru', 'en');
  CREATE TYPE "public"."enum_news_format" AS ENUM('visual', 'html');
  CREATE TYPE "public"."enum_news_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__news_v_version_lang" AS ENUM('ky', 'ru', 'en');
  CREATE TYPE "public"."enum__news_v_version_format" AS ENUM('visual', 'html');
  CREATE TYPE "public"."enum__news_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_projects_lang" AS ENUM('ky', 'ru', 'en');
  CREATE TYPE "public"."enum_projects_format" AS ENUM('visual', 'html');
  CREATE TYPE "public"."enum_projects_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__projects_v_version_lang" AS ENUM('ky', 'ru', 'en');
  CREATE TYPE "public"."enum__projects_v_version_format" AS ENUM('visual', 'html');
  CREATE TYPE "public"."enum__projects_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_page_text_rows_kind" AS ENUM('heading', 'text', 'button', 'link', 'image');
  CREATE TYPE "public"."enum_pages_lang" AS ENUM('ky', 'ru', 'en');
  CREATE TYPE "public"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__page_text_rows_v_kind" AS ENUM('heading', 'text', 'button', 'link', 'image');
  CREATE TYPE "public"."enum__pages_v_version_lang" AS ENUM('ky', 'ru', 'en');
  CREATE TYPE "public"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_site_settings_footer_texts_kind" AS ENUM('text', 'link');
  CREATE TYPE "public"."enum_site_settings_social_network" AS ENUM('facebook', 'telegram', 'instagram', 'whatsapp');
  CREATE TYPE "public"."enum_site_settings_lang" AS ENUM('ky', 'ru', 'en');
  CREATE TYPE "public"."enum_users_roles" AS ENUM('admin', 'editor', 'author', 'operator');
  CREATE TABLE "applications" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"organization" varchar NOT NULL,
  	"director" varchar NOT NULL,
  	"phone" varchar NOT NULL,
  	"lang" "enum_applications_lang" NOT NULL,
  	"status" "enum_applications_status" DEFAULT 'new' NOT NULL,
  	"note" varchar,
  	"mail_status" "enum_applications_mail_status" DEFAULT 'off' NOT NULL,
  	"submitted_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "applications_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"application_files_id" integer
  );
  
  CREATE TABLE "application_files" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric
  );
  
  CREATE TABLE "news" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"lang" "enum_news_lang",
  	"date" timestamp(3) with time zone,
  	"translation_group" varchar,
  	"url" varchar,
  	"format" "enum_news_format" DEFAULT 'visual',
  	"body" jsonb,
  	"content" varchar,
  	"cover_id" integer,
  	"excerpt" varchar,
  	"thumbnail" numeric,
  	"gallery" jsonb,
  	"categories" jsonb,
  	"tags" jsonb,
  	"head" varchar,
  	"wp_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_news_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "news_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "_news_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_lang" "enum__news_v_version_lang",
  	"version_date" timestamp(3) with time zone,
  	"version_translation_group" varchar,
  	"version_url" varchar,
  	"version_format" "enum__news_v_version_format" DEFAULT 'visual',
  	"version_body" jsonb,
  	"version_content" varchar,
  	"version_cover_id" integer,
  	"version_excerpt" varchar,
  	"version_thumbnail" numeric,
  	"version_gallery" jsonb,
  	"version_categories" jsonb,
  	"version_tags" jsonb,
  	"version_head" varchar,
  	"version_wp_id" numeric,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__news_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_news_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "projects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"lang" "enum_projects_lang",
  	"date" timestamp(3) with time zone,
  	"translation_group" varchar,
  	"url" varchar,
  	"format" "enum_projects_format" DEFAULT 'visual',
  	"body" jsonb,
  	"content" varchar,
  	"cover_id" integer,
  	"excerpt" varchar,
  	"thumbnail" numeric,
  	"gallery" jsonb,
  	"categories" jsonb,
  	"tags" jsonb,
  	"head" varchar,
  	"wp_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_projects_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "projects_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "_projects_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_lang" "enum__projects_v_version_lang",
  	"version_date" timestamp(3) with time zone,
  	"version_translation_group" varchar,
  	"version_url" varchar,
  	"version_format" "enum__projects_v_version_format" DEFAULT 'visual',
  	"version_body" jsonb,
  	"version_content" varchar,
  	"version_cover_id" integer,
  	"version_excerpt" varchar,
  	"version_thumbnail" numeric,
  	"version_gallery" jsonb,
  	"version_categories" jsonb,
  	"version_tags" jsonb,
  	"version_head" varchar,
  	"version_wp_id" numeric,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__projects_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_projects_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "page_text_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"path" varchar,
  	"original" varchar,
  	"kind" "enum_page_text_rows_kind",
  	"value" varchar
  );
  
  CREATE TABLE "pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"lang" "enum_pages_lang",
  	"url" varchar,
  	"name" varchar,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"text" varchar,
  	"wp_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_pages_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_page_text_rows_v" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"path" varchar,
  	"original" varchar,
  	"kind" "enum__page_text_rows_v_kind",
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_lang" "enum__pages_v_version_lang",
  	"version_url" varchar,
  	"version_name" varchar,
  	"version_seo_title" varchar,
  	"version_seo_description" varchar,
  	"version_text" varchar,
  	"version_wp_id" numeric,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__pages_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "supplier_tables_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"phone" varchar,
  	"link" varchar
  );
  
  CREATE TABLE "supplier_tables" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wp_id" numeric NOT NULL,
  	"title" varchar NOT NULL,
  	"headers_name" varchar,
  	"headers_description" varchar,
  	"headers_phone" varchar,
  	"headers_link" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "site_settings_menu_children" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"item_id" numeric,
  	"label" varchar NOT NULL,
  	"href" varchar
  );
  
  CREATE TABLE "site_settings_menu" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"item_id" numeric,
  	"label" varchar NOT NULL,
  	"href" varchar
  );
  
  CREATE TABLE "site_settings_footer_texts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"path" varchar NOT NULL,
  	"kind" "enum_site_settings_footer_texts_kind" NOT NULL,
  	"value" varchar,
  	"original" varchar NOT NULL
  );
  
  CREATE TABLE "site_settings_social" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"network" "enum_site_settings_social_network",
  	"href" varchar
  );
  
  CREATE TABLE "site_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"lang" "enum_site_settings_lang" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar NOT NULL,
  	"caption" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_medium_url" varchar,
  	"sizes_medium_width" numeric,
  	"sizes_medium_height" numeric,
  	"sizes_medium_mime_type" varchar,
  	"sizes_medium_filesize" numeric,
  	"sizes_medium_filename" varchar,
  	"sizes_large_url" varchar,
  	"sizes_large_width" numeric,
  	"sizes_large_height" numeric,
  	"sizes_large_mime_type" varchar,
  	"sizes_large_filesize" numeric,
  	"sizes_large_filename" varchar,
  	"sizes_thumbnail_url" varchar,
  	"sizes_thumbnail_width" numeric,
  	"sizes_thumbnail_height" numeric,
  	"sizes_thumbnail_mime_type" varchar,
  	"sizes_thumbnail_filesize" numeric,
  	"sizes_thumbnail_filename" varchar,
  	"sizes_medium_large_url" varchar,
  	"sizes_medium_large_width" numeric,
  	"sizes_medium_large_height" numeric,
  	"sizes_medium_large_mime_type" varchar,
  	"sizes_medium_large_filesize" numeric,
  	"sizes_medium_large_filename" varchar,
  	"sizes_1536x1536_url" varchar,
  	"sizes_1536x1536_width" numeric,
  	"sizes_1536x1536_height" numeric,
  	"sizes_1536x1536_mime_type" varchar,
  	"sizes_1536x1536_filesize" numeric,
  	"sizes_1536x1536_filename" varchar,
  	"sizes_2048x2048_url" varchar,
  	"sizes_2048x2048_width" numeric,
  	"sizes_2048x2048_height" numeric,
  	"sizes_2048x2048_mime_type" varchar,
  	"sizes_2048x2048_filesize" numeric,
  	"sizes_2048x2048_filename" varchar,
  	"sizes_boldthemes_small_url" varchar,
  	"sizes_boldthemes_small_width" numeric,
  	"sizes_boldthemes_small_height" numeric,
  	"sizes_boldthemes_small_mime_type" varchar,
  	"sizes_boldthemes_small_filesize" numeric,
  	"sizes_boldthemes_small_filename" varchar,
  	"sizes_boldthemes_small_rectangle_url" varchar,
  	"sizes_boldthemes_small_rectangle_width" numeric,
  	"sizes_boldthemes_small_rectangle_height" numeric,
  	"sizes_boldthemes_small_rectangle_mime_type" varchar,
  	"sizes_boldthemes_small_rectangle_filesize" numeric,
  	"sizes_boldthemes_small_rectangle_filename" varchar,
  	"sizes_boldthemes_small_square_url" varchar,
  	"sizes_boldthemes_small_square_width" numeric,
  	"sizes_boldthemes_small_square_height" numeric,
  	"sizes_boldthemes_small_square_mime_type" varchar,
  	"sizes_boldthemes_small_square_filesize" numeric,
  	"sizes_boldthemes_small_square_filename" varchar,
  	"sizes_boldthemes_medium_url" varchar,
  	"sizes_boldthemes_medium_width" numeric,
  	"sizes_boldthemes_medium_height" numeric,
  	"sizes_boldthemes_medium_mime_type" varchar,
  	"sizes_boldthemes_medium_filesize" numeric,
  	"sizes_boldthemes_medium_filename" varchar,
  	"sizes_boldthemes_medium_rectangle_url" varchar,
  	"sizes_boldthemes_medium_rectangle_width" numeric,
  	"sizes_boldthemes_medium_rectangle_height" numeric,
  	"sizes_boldthemes_medium_rectangle_mime_type" varchar,
  	"sizes_boldthemes_medium_rectangle_filesize" numeric,
  	"sizes_boldthemes_medium_rectangle_filename" varchar,
  	"sizes_boldthemes_medium_square_url" varchar,
  	"sizes_boldthemes_medium_square_width" numeric,
  	"sizes_boldthemes_medium_square_height" numeric,
  	"sizes_boldthemes_medium_square_mime_type" varchar,
  	"sizes_boldthemes_medium_square_filesize" numeric,
  	"sizes_boldthemes_medium_square_filename" varchar,
  	"sizes_boldthemes_large_square_url" varchar,
  	"sizes_boldthemes_large_square_width" numeric,
  	"sizes_boldthemes_large_square_height" numeric,
  	"sizes_boldthemes_large_square_mime_type" varchar,
  	"sizes_boldthemes_large_square_filesize" numeric,
  	"sizes_boldthemes_large_square_filename" varchar,
  	"sizes_boldthemes_large_rectangle_url" varchar,
  	"sizes_boldthemes_large_rectangle_width" numeric,
  	"sizes_boldthemes_large_rectangle_height" numeric,
  	"sizes_boldthemes_large_rectangle_mime_type" varchar,
  	"sizes_boldthemes_large_rectangle_filesize" numeric,
  	"sizes_boldthemes_large_rectangle_filename" varchar,
  	"sizes_boldthemes_large_vertical_rectangle_url" varchar,
  	"sizes_boldthemes_large_vertical_rectangle_width" numeric,
  	"sizes_boldthemes_large_vertical_rectangle_height" numeric,
  	"sizes_boldthemes_large_vertical_rectangle_mime_type" varchar,
  	"sizes_boldthemes_large_vertical_rectangle_filesize" numeric,
  	"sizes_boldthemes_large_vertical_rectangle_filename" varchar
  );
  
  CREATE TABLE "users_roles" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_users_roles",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"applications_id" integer,
  	"application_files_id" integer,
  	"news_id" integer,
  	"projects_id" integer,
  	"pages_id" integer,
  	"supplier_tables_id" integer,
  	"site_settings_id" integer,
  	"media_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "applications_rels" ADD CONSTRAINT "applications_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "applications_rels" ADD CONSTRAINT "applications_rels_application_files_fk" FOREIGN KEY ("application_files_id") REFERENCES "public"."application_files"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "news" ADD CONSTRAINT "news_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "news_rels" ADD CONSTRAINT "news_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."news"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "news_rels" ADD CONSTRAINT "news_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_news_v" ADD CONSTRAINT "_news_v_parent_id_news_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."news"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_news_v" ADD CONSTRAINT "_news_v_version_cover_id_media_id_fk" FOREIGN KEY ("version_cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_news_v_rels" ADD CONSTRAINT "_news_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_news_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_news_v_rels" ADD CONSTRAINT "_news_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "projects" ADD CONSTRAINT "projects_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "projects_rels" ADD CONSTRAINT "projects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "projects_rels" ADD CONSTRAINT "projects_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_projects_v" ADD CONSTRAINT "_projects_v_parent_id_projects_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_projects_v" ADD CONSTRAINT "_projects_v_version_cover_id_media_id_fk" FOREIGN KEY ("version_cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_projects_v_rels" ADD CONSTRAINT "_projects_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_projects_v_rels" ADD CONSTRAINT "_projects_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "page_text_rows" ADD CONSTRAINT "page_text_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_page_text_rows_v" ADD CONSTRAINT "_page_text_rows_v_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "supplier_tables_rows" ADD CONSTRAINT "supplier_tables_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."supplier_tables"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_menu_children" ADD CONSTRAINT "site_settings_menu_children_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings_menu"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_menu" ADD CONSTRAINT "site_settings_menu_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_footer_texts" ADD CONSTRAINT "site_settings_footer_texts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_social" ADD CONSTRAINT "site_settings_social_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_roles" ADD CONSTRAINT "users_roles_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_applications_fk" FOREIGN KEY ("applications_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_application_files_fk" FOREIGN KEY ("application_files_id") REFERENCES "public"."application_files"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_news_fk" FOREIGN KEY ("news_id") REFERENCES "public"."news"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_projects_fk" FOREIGN KEY ("projects_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_supplier_tables_fk" FOREIGN KEY ("supplier_tables_id") REFERENCES "public"."supplier_tables"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_site_settings_fk" FOREIGN KEY ("site_settings_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "applications_updated_at_idx" ON "applications" USING btree ("updated_at");
  CREATE INDEX "applications_created_at_idx" ON "applications" USING btree ("created_at");
  CREATE INDEX "applications_rels_order_idx" ON "applications_rels" USING btree ("order");
  CREATE INDEX "applications_rels_parent_idx" ON "applications_rels" USING btree ("parent_id");
  CREATE INDEX "applications_rels_path_idx" ON "applications_rels" USING btree ("path");
  CREATE INDEX "applications_rels_application_files_id_idx" ON "applications_rels" USING btree ("application_files_id");
  CREATE INDEX "application_files_updated_at_idx" ON "application_files" USING btree ("updated_at");
  CREATE INDEX "application_files_created_at_idx" ON "application_files" USING btree ("created_at");
  CREATE UNIQUE INDEX "application_files_filename_idx" ON "application_files" USING btree ("filename");
  CREATE INDEX "news_translation_group_idx" ON "news" USING btree ("translation_group");
  CREATE UNIQUE INDEX "news_url_idx" ON "news" USING btree ("url");
  CREATE INDEX "news_cover_idx" ON "news" USING btree ("cover_id");
  CREATE UNIQUE INDEX "news_wp_id_idx" ON "news" USING btree ("wp_id");
  CREATE INDEX "news_updated_at_idx" ON "news" USING btree ("updated_at");
  CREATE INDEX "news_created_at_idx" ON "news" USING btree ("created_at");
  CREATE INDEX "news__status_idx" ON "news" USING btree ("_status");
  CREATE INDEX "news_rels_order_idx" ON "news_rels" USING btree ("order");
  CREATE INDEX "news_rels_parent_idx" ON "news_rels" USING btree ("parent_id");
  CREATE INDEX "news_rels_path_idx" ON "news_rels" USING btree ("path");
  CREATE INDEX "news_rels_media_id_idx" ON "news_rels" USING btree ("media_id");
  CREATE INDEX "_news_v_parent_idx" ON "_news_v" USING btree ("parent_id");
  CREATE INDEX "_news_v_version_version_translation_group_idx" ON "_news_v" USING btree ("version_translation_group");
  CREATE INDEX "_news_v_version_version_url_idx" ON "_news_v" USING btree ("version_url");
  CREATE INDEX "_news_v_version_version_cover_idx" ON "_news_v" USING btree ("version_cover_id");
  CREATE INDEX "_news_v_version_version_wp_id_idx" ON "_news_v" USING btree ("version_wp_id");
  CREATE INDEX "_news_v_version_version_updated_at_idx" ON "_news_v" USING btree ("version_updated_at");
  CREATE INDEX "_news_v_version_version_created_at_idx" ON "_news_v" USING btree ("version_created_at");
  CREATE INDEX "_news_v_version_version__status_idx" ON "_news_v" USING btree ("version__status");
  CREATE INDEX "_news_v_created_at_idx" ON "_news_v" USING btree ("created_at");
  CREATE INDEX "_news_v_updated_at_idx" ON "_news_v" USING btree ("updated_at");
  CREATE INDEX "_news_v_latest_idx" ON "_news_v" USING btree ("latest");
  CREATE INDEX "_news_v_rels_order_idx" ON "_news_v_rels" USING btree ("order");
  CREATE INDEX "_news_v_rels_parent_idx" ON "_news_v_rels" USING btree ("parent_id");
  CREATE INDEX "_news_v_rels_path_idx" ON "_news_v_rels" USING btree ("path");
  CREATE INDEX "_news_v_rels_media_id_idx" ON "_news_v_rels" USING btree ("media_id");
  CREATE INDEX "projects_translation_group_idx" ON "projects" USING btree ("translation_group");
  CREATE UNIQUE INDEX "projects_url_idx" ON "projects" USING btree ("url");
  CREATE INDEX "projects_cover_idx" ON "projects" USING btree ("cover_id");
  CREATE UNIQUE INDEX "projects_wp_id_idx" ON "projects" USING btree ("wp_id");
  CREATE INDEX "projects_updated_at_idx" ON "projects" USING btree ("updated_at");
  CREATE INDEX "projects_created_at_idx" ON "projects" USING btree ("created_at");
  CREATE INDEX "projects__status_idx" ON "projects" USING btree ("_status");
  CREATE INDEX "projects_rels_order_idx" ON "projects_rels" USING btree ("order");
  CREATE INDEX "projects_rels_parent_idx" ON "projects_rels" USING btree ("parent_id");
  CREATE INDEX "projects_rels_path_idx" ON "projects_rels" USING btree ("path");
  CREATE INDEX "projects_rels_media_id_idx" ON "projects_rels" USING btree ("media_id");
  CREATE INDEX "_projects_v_parent_idx" ON "_projects_v" USING btree ("parent_id");
  CREATE INDEX "_projects_v_version_version_translation_group_idx" ON "_projects_v" USING btree ("version_translation_group");
  CREATE INDEX "_projects_v_version_version_url_idx" ON "_projects_v" USING btree ("version_url");
  CREATE INDEX "_projects_v_version_version_cover_idx" ON "_projects_v" USING btree ("version_cover_id");
  CREATE INDEX "_projects_v_version_version_wp_id_idx" ON "_projects_v" USING btree ("version_wp_id");
  CREATE INDEX "_projects_v_version_version_updated_at_idx" ON "_projects_v" USING btree ("version_updated_at");
  CREATE INDEX "_projects_v_version_version_created_at_idx" ON "_projects_v" USING btree ("version_created_at");
  CREATE INDEX "_projects_v_version_version__status_idx" ON "_projects_v" USING btree ("version__status");
  CREATE INDEX "_projects_v_created_at_idx" ON "_projects_v" USING btree ("created_at");
  CREATE INDEX "_projects_v_updated_at_idx" ON "_projects_v" USING btree ("updated_at");
  CREATE INDEX "_projects_v_latest_idx" ON "_projects_v" USING btree ("latest");
  CREATE INDEX "_projects_v_rels_order_idx" ON "_projects_v_rels" USING btree ("order");
  CREATE INDEX "_projects_v_rels_parent_idx" ON "_projects_v_rels" USING btree ("parent_id");
  CREATE INDEX "_projects_v_rels_path_idx" ON "_projects_v_rels" USING btree ("path");
  CREATE INDEX "_projects_v_rels_media_id_idx" ON "_projects_v_rels" USING btree ("media_id");
  CREATE INDEX "page_text_rows_order_idx" ON "page_text_rows" USING btree ("_order");
  CREATE INDEX "page_text_rows_parent_id_idx" ON "page_text_rows" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_url_idx" ON "pages" USING btree ("url");
  CREATE UNIQUE INDEX "pages_wp_id_idx" ON "pages" USING btree ("wp_id");
  CREATE INDEX "pages_updated_at_idx" ON "pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "pages" USING btree ("created_at");
  CREATE INDEX "pages__status_idx" ON "pages" USING btree ("_status");
  CREATE INDEX "_page_text_rows_v_order_idx" ON "_page_text_rows_v" USING btree ("_order");
  CREATE INDEX "_page_text_rows_v_parent_id_idx" ON "_page_text_rows_v" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_parent_idx" ON "_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_version_url_idx" ON "_pages_v" USING btree ("version_url");
  CREATE INDEX "_pages_v_version_version_wp_id_idx" ON "_pages_v" USING btree ("version_wp_id");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "_pages_v" USING btree ("version__status");
  CREATE INDEX "_pages_v_created_at_idx" ON "_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_latest_idx" ON "_pages_v" USING btree ("latest");
  CREATE INDEX "supplier_tables_rows_order_idx" ON "supplier_tables_rows" USING btree ("_order");
  CREATE INDEX "supplier_tables_rows_parent_id_idx" ON "supplier_tables_rows" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "supplier_tables_wp_id_idx" ON "supplier_tables" USING btree ("wp_id");
  CREATE INDEX "supplier_tables_updated_at_idx" ON "supplier_tables" USING btree ("updated_at");
  CREATE INDEX "supplier_tables_created_at_idx" ON "supplier_tables" USING btree ("created_at");
  CREATE INDEX "site_settings_menu_children_order_idx" ON "site_settings_menu_children" USING btree ("_order");
  CREATE INDEX "site_settings_menu_children_parent_id_idx" ON "site_settings_menu_children" USING btree ("_parent_id");
  CREATE INDEX "site_settings_menu_order_idx" ON "site_settings_menu" USING btree ("_order");
  CREATE INDEX "site_settings_menu_parent_id_idx" ON "site_settings_menu" USING btree ("_parent_id");
  CREATE INDEX "site_settings_footer_texts_order_idx" ON "site_settings_footer_texts" USING btree ("_order");
  CREATE INDEX "site_settings_footer_texts_parent_id_idx" ON "site_settings_footer_texts" USING btree ("_parent_id");
  CREATE INDEX "site_settings_social_order_idx" ON "site_settings_social" USING btree ("_order");
  CREATE INDEX "site_settings_social_parent_id_idx" ON "site_settings_social" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "site_settings_lang_idx" ON "site_settings" USING btree ("lang");
  CREATE INDEX "site_settings_updated_at_idx" ON "site_settings" USING btree ("updated_at");
  CREATE INDEX "site_settings_created_at_idx" ON "site_settings" USING btree ("created_at");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE INDEX "media_sizes_medium_sizes_medium_filename_idx" ON "media" USING btree ("sizes_medium_filename");
  CREATE INDEX "media_sizes_large_sizes_large_filename_idx" ON "media" USING btree ("sizes_large_filename");
  CREATE INDEX "media_sizes_thumbnail_sizes_thumbnail_filename_idx" ON "media" USING btree ("sizes_thumbnail_filename");
  CREATE INDEX "media_sizes_medium_large_sizes_medium_large_filename_idx" ON "media" USING btree ("sizes_medium_large_filename");
  CREATE INDEX "media_sizes_1536x1536_sizes_1536x1536_filename_idx" ON "media" USING btree ("sizes_1536x1536_filename");
  CREATE INDEX "media_sizes_2048x2048_sizes_2048x2048_filename_idx" ON "media" USING btree ("sizes_2048x2048_filename");
  CREATE INDEX "media_sizes_boldthemes_small_sizes_boldthemes_small_file_idx" ON "media" USING btree ("sizes_boldthemes_small_filename");
  CREATE INDEX "media_sizes_boldthemes_small_rectangle_sizes_boldthemes__idx" ON "media" USING btree ("sizes_boldthemes_small_rectangle_filename");
  CREATE INDEX "media_sizes_boldthemes_small_square_sizes_boldthemes_sma_idx" ON "media" USING btree ("sizes_boldthemes_small_square_filename");
  CREATE INDEX "media_sizes_boldthemes_medium_sizes_boldthemes_medium_fi_idx" ON "media" USING btree ("sizes_boldthemes_medium_filename");
  CREATE INDEX "media_sizes_boldthemes_medium_rectangle_sizes_boldthemes_idx" ON "media" USING btree ("sizes_boldthemes_medium_rectangle_filename");
  CREATE INDEX "media_sizes_boldthemes_medium_square_sizes_boldthemes_me_idx" ON "media" USING btree ("sizes_boldthemes_medium_square_filename");
  CREATE INDEX "media_sizes_boldthemes_large_square_sizes_boldthemes_lar_idx" ON "media" USING btree ("sizes_boldthemes_large_square_filename");
  CREATE INDEX "media_sizes_boldthemes_large_rectangle_sizes_boldthemes__idx" ON "media" USING btree ("sizes_boldthemes_large_rectangle_filename");
  CREATE INDEX "media_sizes_boldthemes_large_vertical_rectangle_sizes_bo_idx" ON "media" USING btree ("sizes_boldthemes_large_vertical_rectangle_filename");
  CREATE INDEX "users_roles_order_idx" ON "users_roles" USING btree ("order");
  CREATE INDEX "users_roles_parent_idx" ON "users_roles" USING btree ("parent_id");
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_applications_id_idx" ON "payload_locked_documents_rels" USING btree ("applications_id");
  CREATE INDEX "payload_locked_documents_rels_application_files_id_idx" ON "payload_locked_documents_rels" USING btree ("application_files_id");
  CREATE INDEX "payload_locked_documents_rels_news_id_idx" ON "payload_locked_documents_rels" USING btree ("news_id");
  CREATE INDEX "payload_locked_documents_rels_projects_id_idx" ON "payload_locked_documents_rels" USING btree ("projects_id");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_supplier_tables_id_idx" ON "payload_locked_documents_rels" USING btree ("supplier_tables_id");
  CREATE INDEX "payload_locked_documents_rels_site_settings_id_idx" ON "payload_locked_documents_rels" USING btree ("site_settings_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "applications" CASCADE;
  DROP TABLE "applications_rels" CASCADE;
  DROP TABLE "application_files" CASCADE;
  DROP TABLE "news" CASCADE;
  DROP TABLE "news_rels" CASCADE;
  DROP TABLE "_news_v" CASCADE;
  DROP TABLE "_news_v_rels" CASCADE;
  DROP TABLE "projects" CASCADE;
  DROP TABLE "projects_rels" CASCADE;
  DROP TABLE "_projects_v" CASCADE;
  DROP TABLE "_projects_v_rels" CASCADE;
  DROP TABLE "page_text_rows" CASCADE;
  DROP TABLE "pages" CASCADE;
  DROP TABLE "_page_text_rows_v" CASCADE;
  DROP TABLE "_pages_v" CASCADE;
  DROP TABLE "supplier_tables_rows" CASCADE;
  DROP TABLE "supplier_tables" CASCADE;
  DROP TABLE "site_settings_menu_children" CASCADE;
  DROP TABLE "site_settings_menu" CASCADE;
  DROP TABLE "site_settings_footer_texts" CASCADE;
  DROP TABLE "site_settings_social" CASCADE;
  DROP TABLE "site_settings" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "users_roles" CASCADE;
  DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TYPE "public"."enum_applications_lang";
  DROP TYPE "public"."enum_applications_status";
  DROP TYPE "public"."enum_applications_mail_status";
  DROP TYPE "public"."enum_news_lang";
  DROP TYPE "public"."enum_news_format";
  DROP TYPE "public"."enum_news_status";
  DROP TYPE "public"."enum__news_v_version_lang";
  DROP TYPE "public"."enum__news_v_version_format";
  DROP TYPE "public"."enum__news_v_version_status";
  DROP TYPE "public"."enum_projects_lang";
  DROP TYPE "public"."enum_projects_format";
  DROP TYPE "public"."enum_projects_status";
  DROP TYPE "public"."enum__projects_v_version_lang";
  DROP TYPE "public"."enum__projects_v_version_format";
  DROP TYPE "public"."enum__projects_v_version_status";
  DROP TYPE "public"."enum_page_text_rows_kind";
  DROP TYPE "public"."enum_pages_lang";
  DROP TYPE "public"."enum_pages_status";
  DROP TYPE "public"."enum__page_text_rows_v_kind";
  DROP TYPE "public"."enum__pages_v_version_lang";
  DROP TYPE "public"."enum__pages_v_version_status";
  DROP TYPE "public"."enum_site_settings_footer_texts_kind";
  DROP TYPE "public"."enum_site_settings_social_network";
  DROP TYPE "public"."enum_site_settings_lang";
  DROP TYPE "public"."enum_users_roles";`)
}
