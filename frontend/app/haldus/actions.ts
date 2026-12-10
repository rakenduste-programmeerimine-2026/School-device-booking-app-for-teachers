"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { errorMessages } from "./error-messages";

const field = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
};

// The URL carries a key, not text, so a crafted link cannot show an admin a made-up message.
async function finish(error: { code?: string; message: string } | null) {
  // The page shows "Salvestatud." for ?saved, so the admin knows the change went through.
  // The value is unique per save, so a second save shows a new message instead of the old one.
  if (!error) redirect(`/haldus?saved=${Date.now()}`);
  const key = error.code && error.code in errorMessages ? error.code : error.message in errorMessages ? error.message : "default";
  redirect(`/haldus?error=${key}`);
}

// An update or delete that matches no row has no error, e.g. another admin already removed it.
async function finishChange({ data, error }: { data: unknown[] | null; error: Parameters<typeof finish>[0] }) {
  return finish(error ?? (data?.length ? null : { message: "not_found" }));
}

// A device quantity is a whole number of at least 1; NaN or 2.5 would only fail in the database.
const quantityOf = (formData: FormData) => {
  const quantity = Number(field(formData, "quantity"));
  return Number.isInteger(quantity) && quantity >= 1 ? quantity : null;
};

// Checked here because RLS makes a non-admin's update or delete match 0 rows without an error.
async function adminClient() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/login");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");
  return supabase;
}

export async function addDevice(formData: FormData) {
  const supabase = await adminClient();
  if (!field(formData, "name")) return finish({ message: "empty_name" });
  const quantity = quantityOf(formData);
  if (!quantity) return finish({ message: "invalid_quantity" });
  const { error } = await supabase.from("device_types").insert({ name: field(formData, "name"), total_quantity: quantity });
  return finish(error);
}

export async function updateDevice(formData: FormData) {
  const supabase = await adminClient();
  if (!field(formData, "name")) return finish({ message: "empty_name" });
  const quantity = quantityOf(formData);
  if (!quantity) return finish({ message: "invalid_quantity" });
  const result = await supabase
    .from("device_types")
    .update({ name: field(formData, "name"), total_quantity: quantity })
    .eq("id", Number(field(formData, "id")))
    .select("id");
  return finishChange(result);
}

// Devices are archived, never deleted, so their old bookings keep a device to point at.
export async function setDeviceArchived(formData: FormData) {
  const supabase = await adminClient();
  const result = await supabase
    .from("device_types")
    .update({ archived_at: field(formData, "archive") === "1" ? new Date().toISOString() : null })
    .eq("id", Number(field(formData, "id")))
    .select("id");
  return finishChange(result);
}

export async function addAllowedEmail(formData: FormData) {
  const supabase = await adminClient();
  const { error } = await supabase.from("allowed_emails").insert({
    email: field(formData, "email").toLowerCase(),
    role: field(formData, "role") === "admin" ? "admin" : "teacher",
  });
  return finish(error);
}

export async function removeAllowedEmail(formData: FormData) {
  const supabase = await adminClient();
  const result = await supabase.from("allowed_emails").delete().eq("email", field(formData, "email")).select("email");
  return finishChange(result);
}

const id = (formData: FormData) => Number(field(formData, "id"));

const schoolYearFields = (formData: FormData) => ({
  starts_on: field(formData, "starts_on"),
  ends_on: field(formData, "ends_on"),
});

const periodFields = (formData: FormData) => ({
  school_year_id: Number(field(formData, "school_year_id")),
  kind: field(formData, "kind") as "break" | "public_holiday" | "day_off",
  name: field(formData, "name"),
  ...schoolYearFields(formData),
});

const lessonFields = (formData: FormData) => ({
  lesson_number: Number(field(formData, "lesson_number")),
  starts_time: field(formData, "starts_time"),
  ends_time: field(formData, "ends_time"),
});

export async function addSchoolYear(formData: FormData) {
  const supabase = await adminClient();
  const { error } = await supabase.from("school_years").insert(schoolYearFields(formData));
  return finish(error);
}

export async function updateSchoolYear(formData: FormData) {
  const supabase = await adminClient();
  const result = await supabase.from("school_years").update(schoolYearFields(formData)).eq("id", id(formData)).select("id");
  return finishChange(result);
}

// Deleting a year also deletes its non-teaching periods (on delete cascade).
export async function deleteSchoolYear(formData: FormData) {
  const supabase = await adminClient();
  const result = await supabase.from("school_years").delete().eq("id", id(formData)).select("id");
  return finishChange(result);
}

export async function addNonTeachingPeriod(formData: FormData) {
  const supabase = await adminClient();
  const { error } = await supabase.from("non_teaching_periods").insert(periodFields(formData));
  return finish(error);
}

export async function updateNonTeachingPeriod(formData: FormData) {
  const supabase = await adminClient();
  const result = await supabase.from("non_teaching_periods").update(periodFields(formData)).eq("id", id(formData)).select("id");
  return finishChange(result);
}

export async function deleteNonTeachingPeriod(formData: FormData) {
  const supabase = await adminClient();
  const result = await supabase.from("non_teaching_periods").delete().eq("id", id(formData)).select("id");
  return finishChange(result);
}

export async function addLessonPeriod(formData: FormData) {
  const supabase = await adminClient();
  const { error } = await supabase.from("lesson_periods").insert(lessonFields(formData));
  return finish(error);
}

export async function updateLessonPeriod(formData: FormData) {
  const supabase = await adminClient();
  const result = await supabase.from("lesson_periods").update(lessonFields(formData)).eq("id", id(formData)).select("id");
  return finishChange(result);
}

export async function deleteLessonPeriod(formData: FormData) {
  const supabase = await adminClient();
  const result = await supabase.from("lesson_periods").delete().eq("id", id(formData)).select("id");
  return finishChange(result);
}
