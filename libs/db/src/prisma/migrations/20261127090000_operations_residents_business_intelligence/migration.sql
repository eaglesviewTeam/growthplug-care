-- CreateEnum
CREATE TYPE "resident_status" AS ENUM ('ENQUIRY', 'ASSESSMENT', 'OFFERED', 'ADMITTED', 'ON_LEAVE', 'IN_HOSPITAL', 'DISCHARGED', 'DECEASED', 'DECLINED');

-- CreateEnum
CREATE TYPE "room_status" AS ENUM ('AVAILABLE', 'OCCUPIED', 'RESERVED', 'OUT_OF_SERVICE');

-- CreateEnum
CREATE TYPE "resident_resuscitation_status" AS ENUM ('NOT_RECORDED', 'FOR_RESUSCITATION', 'DNACPR_IN_PLACE');

-- CreateEnum
CREATE TYPE "care_plan_status" AS ENUM ('DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "assessment_type" AS ENUM ('PRE_ADMISSION', 'FALLS', 'PRESSURE_ULCER', 'NUTRITION', 'MOBILITY', 'MENTAL_CAPACITY', 'PAIN', 'CONTINENCE', 'OTHER');

-- CreateEnum
CREATE TYPE "observation_type" AS ENUM ('VITALS', 'WEIGHT', 'FLUID_INTAKE', 'FOOD_INTAKE', 'BOWEL', 'MOOD', 'REPOSITIONING', 'BLOOD_GLUCOSE', 'OTHER');

-- CreateEnum
CREATE TYPE "asset_category" AS ENUM ('BUILDING', 'FACILITY', 'EQUIPMENT', 'FURNITURE', 'MEDICAL_DEVICE', 'IT_EQUIPMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "asset_status" AS ENUM ('ACTIVE', 'IN_REPAIR', 'OUT_OF_SERVICE', 'RETIRED', 'DISPOSED');

-- CreateEnum
CREATE TYPE "work_order_type" AS ENUM ('PREVENTIVE', 'REACTIVE', 'INSPECTION');

-- CreateEnum
CREATE TYPE "work_order_status" AS ENUM ('REPORTED', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_PARTS', 'COMPLETED', 'VERIFIED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "outbreak_type" AS ENUM ('NOROVIRUS', 'COVID_19', 'INFLUENZA', 'SCABIES', 'C_DIFFICILE', 'OTHER');

-- CreateEnum
CREATE TYPE "outbreak_status" AS ENUM ('SUSPECTED', 'CONFIRMED', 'CONTAINED', 'CLOSED');

-- CreateEnum
CREATE TYPE "menu_status" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "meal_type" AS ENUM ('BREAKFAST', 'LUNCH', 'TEA', 'SUPPER', 'SNACK');

-- CreateEnum
CREATE TYPE "kitchen_check_type" AS ENUM ('FRIDGE_TEMPERATURE', 'FREEZER_TEMPERATURE', 'HOT_HOLDING', 'PROBE_CALIBRATION', 'CLEANING', 'DELIVERY', 'OPENING', 'CLOSING');

-- CreateEnum
CREATE TYPE "supplier_status" AS ENUM ('PENDING', 'APPROVED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "purchase_request_status" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "purchase_order_status" AS ENUM ('DRAFT', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "continuity_plan_type" AS ENUM ('EMERGENCY', 'BUSINESS_CONTINUITY', 'EVACUATION', 'PANDEMIC', 'UTILITY_FAILURE', 'OTHER');

-- CreateEnum
CREATE TYPE "continuity_plan_status" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "preparedness_check_type" AS ENUM ('FIRE_DRILL', 'EVACUATION_DRILL', 'GENERATOR_TEST', 'EMERGENCY_LIGHTING', 'CONTACT_LIST', 'EMERGENCY_EQUIPMENT', 'PLAN_EXERCISE', 'OTHER');

-- CreateEnum
CREATE TYPE "check_outcome" AS ENUM ('PASS', 'FAIL');

-- CreateEnum
CREATE TYPE "vehicle_status" AS ENUM ('IN_SERVICE', 'OFF_ROAD', 'SOLD');

-- CreateEnum
CREATE TYPE "transport_booking_status" AS ENUM ('REQUESTED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "contract_status" AS ENUM ('ACTIVE', 'EXPIRING', 'EXPIRED', 'TERMINATED');

-- CreateEnum
CREATE TYPE "licence_status" AS ENUM ('ACTIVE', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "insight_kind" AS ENUM ('PREDICTED_NON_COMPLIANCE', 'RISK_SIGNAL', 'AUDIT_RECOMMENDATION', 'WORKFLOW_RECOMMENDATION', 'BENCHMARK', 'PORTFOLIO');

-- CreateEnum
CREATE TYPE "insight_status" AS ENUM ('NEW', 'ACKNOWLEDGED', 'ACTIONED', 'DISMISSED', 'RESOLVED');

-- CreateEnum
CREATE TYPE "classification_status" AS ENUM ('SUGGESTED', 'ACCEPTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "regulatory_update_status" AS ENUM ('NEW', 'REVIEWED', 'ACTIONED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "improvement_plan_status" AS ENUM ('DRAFT', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "task_type" ADD VALUE 'CARE';
ALTER TYPE "task_type" ADD VALUE 'MAINTENANCE';
ALTER TYPE "task_type" ADD VALUE 'HOUSEKEEPING';
ALTER TYPE "task_type" ADD VALUE 'PROCUREMENT';
ALTER TYPE "task_type" ADD VALUE 'CONTINUITY';
ALTER TYPE "task_type" ADD VALUE 'TRANSPORT';
ALTER TYPE "task_type" ADD VALUE 'BUSINESS';

-- CreateTable
CREATE TABLE "rooms" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "floor" TEXT,
    "room_type" TEXT NOT NULL DEFAULT 'Single',
    "capacity" INTEGER NOT NULL DEFAULT 1,
    "status" "room_status" NOT NULL DEFAULT 'AVAILABLE',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "residents" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "preferred_name" TEXT,
    "date_of_birth" TIMESTAMP(3),
    "gender" TEXT,
    "nhs_number_encrypted" TEXT,
    "status" "resident_status" NOT NULL DEFAULT 'ENQUIRY',
    "room_id" TEXT,
    "enquiry_date" TIMESTAMP(3),
    "admission_date" TIMESTAMP(3),
    "discharge_date" TIMESTAMP(3),
    "discharge_reason" TEXT,
    "funding_type" TEXT,
    "previous_address" TEXT,
    "gp_name" TEXT,
    "gp_practice" TEXT,
    "gp_phone" TEXT,
    "allergies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "medical_conditions" TEXT,
    "mobility" TEXT,
    "communication_needs" TEXT,
    "religion" TEXT,
    "cultural_needs" TEXT,
    "lack_of_capacity" BOOLEAN NOT NULL DEFAULT false,
    "dols_in_place" BOOLEAN NOT NULL DEFAULT false,
    "dols_expiry" TIMESTAMP(3),
    "resuscitation_status" "resident_resuscitation_status" NOT NULL DEFAULT 'NOT_RECORDED',
    "key_worker_id" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "residents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resident_contacts" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "relationship" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "is_next_of_kin" BOOLEAN NOT NULL DEFAULT false,
    "is_emergency_contact" BOOLEAN NOT NULL DEFAULT false,
    "has_lasting_power_of_attorney" BOOLEAN NOT NULL DEFAULT false,
    "power_of_attorney_type" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "resident_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resident_room_allocations" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "room_id" TEXT NOT NULL,
    "from_date" TIMESTAMP(3) NOT NULL,
    "to_date" TIMESTAMP(3),
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resident_room_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resident_record_entries" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "author_name" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_confidential" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resident_record_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resident_access_entries" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "user_name" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resident_access_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_plans" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "summary" TEXT,
    "goals" TEXT,
    "interventions" TEXT,
    "risks" TEXT,
    "preferences" TEXT,
    "status" "care_plan_status" NOT NULL DEFAULT 'DRAFT',
    "version_number" INTEGER NOT NULL DEFAULT 1,
    "start_date" TIMESTAMP(3),
    "review_date" TIMESTAMP(3),
    "author_id" TEXT NOT NULL,
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "supersedes_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "care_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_reviews" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_plan_id" TEXT NOT NULL,
    "reviewed_at" TIMESTAMP(3) NOT NULL,
    "reviewer_id" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "notes" TEXT,
    "next_review_at" TIMESTAMP(3),
    "resident_involved" BOOLEAN NOT NULL DEFAULT false,
    "family_involved" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "care_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resident_assessments" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "type" "assessment_type" NOT NULL,
    "assessed_at" TIMESTAMP(3) NOT NULL,
    "assessor_id" TEXT NOT NULL,
    "score" INTEGER,
    "risk_level" "risk_level",
    "answers" JSONB NOT NULL DEFAULT '{}',
    "outcome" TEXT,
    "next_due_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "resident_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_observations" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "type" "observation_type" NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL,
    "recorded_by_id" TEXT NOT NULL,
    "recorded_by_name" TEXT NOT NULL,
    "value_number" DOUBLE PRECISION,
    "value_secondary" DOUBLE PRECISION,
    "unit" TEXT,
    "value_text" TEXT,
    "is_flagged" BOOLEAN NOT NULL DEFAULT false,
    "flag_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "care_observations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assets" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "reference" TEXT NOT NULL,
    "category" "asset_category" NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT,
    "parent_asset_id" TEXT,
    "manufacturer" TEXT,
    "model_name" TEXT,
    "serial_number" TEXT,
    "purchase_date" TIMESTAMP(3),
    "purchase_cost" DECIMAL(65,30),
    "supplier_id" TEXT,
    "warranty_expiry" TIMESTAMP(3),
    "status" "asset_status" NOT NULL DEFAULT 'ACTIVE',
    "condition" TEXT,
    "last_service_at" TIMESTAMP(3),
    "next_service_due" TIMESTAMP(3),
    "owner_id" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "maintenance_schedules" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "asset_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "frequency_days" INTEGER NOT NULL,
    "next_due_at" TIMESTAMP(3) NOT NULL,
    "assignee_id" TEXT,
    "checklist" JSONB NOT NULL DEFAULT '[]',
    "priority" "risk_level" NOT NULL DEFAULT 'MEDIUM',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "maintenance_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_orders" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "type" "work_order_type" NOT NULL,
    "asset_id" TEXT,
    "schedule_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "location" TEXT,
    "priority" "risk_level" NOT NULL DEFAULT 'MEDIUM',
    "status" "work_order_status" NOT NULL DEFAULT 'REPORTED',
    "reported_by_id" TEXT NOT NULL,
    "assignee_id" TEXT,
    "due_date" TIMESTAMP(3),
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "cost" DECIMAL(65,30),
    "labour_hours" DOUBLE PRECISION,
    "resolution_notes" TEXT,
    "checklist_results" JSONB NOT NULL DEFAULT '[]',
    "inspection_passed" BOOLEAN,
    "supplier_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "work_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cleaning_schedules" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "frequency_days" INTEGER NOT NULL DEFAULT 1,
    "checklist" JSONB NOT NULL DEFAULT '[]',
    "assignee_id" TEXT,
    "next_due_at" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "cleaning_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cleaning_checks" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "schedule_id" TEXT,
    "area" TEXT NOT NULL,
    "scheduled_for" TIMESTAMP(3) NOT NULL,
    "completed_at" TIMESTAMP(3),
    "completed_by_id" TEXT,
    "results" JSONB NOT NULL DEFAULT '[]',
    "score" INTEGER,
    "passed" BOOLEAN,
    "notes" TEXT,
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "is_spot_check" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "cleaning_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ipc_outbreaks" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "type" "outbreak_type" NOT NULL,
    "status" "outbreak_status" NOT NULL DEFAULT 'SUSPECTED',
    "title" TEXT NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL,
    "area" TEXT,
    "residents_affected" INTEGER NOT NULL DEFAULT 0,
    "staff_affected" INTEGER NOT NULL DEFAULT 0,
    "control_measures" TEXT,
    "isolation_in_place" BOOLEAN NOT NULL DEFAULT false,
    "reported_to_authority_at" TIMESTAMP(3),
    "authority_reference" TEXT,
    "lead_id" TEXT,
    "contained_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "closure_notes" TEXT,
    "lessons_learned" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "ipc_outbreaks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ipc_audits" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "audited_at" TIMESTAMP(3) NOT NULL,
    "auditor_id" TEXT NOT NULL,
    "hand_hygiene_score" INTEGER,
    "ppe_score" INTEGER,
    "environment_score" INTEGER,
    "overall_score" INTEGER,
    "findings" TEXT,
    "next_due_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "ipc_audits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resident_dietary_profiles" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "resident_id" TEXT NOT NULL,
    "diet_type" TEXT,
    "texture_level" TEXT,
    "fluid_level" TEXT,
    "allergens" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "likes" TEXT,
    "dislikes" TEXT,
    "support_needed" TEXT,
    "is_vegetarian" BOOLEAN NOT NULL DEFAULT false,
    "is_halal" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "resident_dietary_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menus" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "name" TEXT NOT NULL,
    "status" "menu_status" NOT NULL DEFAULT 'DRAFT',
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3),
    "cycle_weeks" INTEGER NOT NULL DEFAULT 1,
    "published_at" TIMESTAMP(3),
    "published_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "menus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_items" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "menu_id" TEXT NOT NULL,
    "week_number" INTEGER NOT NULL DEFAULT 1,
    "day_of_week" INTEGER NOT NULL,
    "meal_type" "meal_type" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "allergens" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dietary_tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kitchen_checks" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "check_type" "kitchen_check_type" NOT NULL,
    "equipment" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL,
    "recorded_by_id" TEXT NOT NULL,
    "value_number" DOUBLE PRECISION,
    "passed" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "corrective_action" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kitchen_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "contact_name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "status" "supplier_status" NOT NULL DEFAULT 'PENDING',
    "rating" INTEGER,
    "payment_terms" TEXT,
    "notes" TEXT,
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_requests" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "justification" TEXT,
    "requested_by_id" TEXT NOT NULL,
    "status" "purchase_request_status" NOT NULL DEFAULT 'DRAFT',
    "total_estimate" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "needed_by" TIMESTAMP(3),
    "submitted_at" TIMESTAMP(3),
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "decision_comments" TEXT,
    "budget_category" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "purchase_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_request_lines" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "request_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(65,30) NOT NULL,
    "unit" TEXT,
    "unit_price" DECIMAL(65,30) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_request_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_orders" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "request_id" TEXT,
    "supplier_id" TEXT NOT NULL,
    "status" "purchase_order_status" NOT NULL DEFAULT 'DRAFT',
    "ordered_at" TIMESTAMP(3),
    "expected_at" TIMESTAMP(3),
    "total" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_order_lines" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(65,30) NOT NULL,
    "unit" TEXT,
    "unit_price" DECIMAL(65,30) NOT NULL,
    "received_quantity" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_order_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goods_receipts" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL,
    "received_by_id" TEXT NOT NULL,
    "notes" TEXT,
    "lines" JSONB NOT NULL DEFAULT '[]',
    "has_discrepancy" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "goods_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budget_lines" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "financial_year" INTEGER NOT NULL,
    "month" INTEGER,
    "category" TEXT NOT NULL,
    "budget_amount" DECIMAL(65,30) NOT NULL,
    "actual_amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "budget_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "business_contracts" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "supplier_id" TEXT,
    "counterparty" TEXT,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3),
    "value" DECIMAL(65,30),
    "renewal_date" TIMESTAMP(3),
    "notice_days" INTEGER NOT NULL DEFAULT 30,
    "status" "contract_status" NOT NULL DEFAULT 'ACTIVE',
    "owner_id" TEXT,
    "auto_renews" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "business_contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "it_licences" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "name" TEXT NOT NULL,
    "vendor" TEXT,
    "seats" INTEGER NOT NULL DEFAULT 1,
    "seats_used" INTEGER NOT NULL DEFAULT 0,
    "annual_cost" DECIMAL(65,30),
    "renewal_date" TIMESTAMP(3),
    "status" "licence_status" NOT NULL DEFAULT 'ACTIVE',
    "owner_id" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "it_licences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "continuity_plans" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "reference" TEXT NOT NULL,
    "type" "continuity_plan_type" NOT NULL,
    "title" TEXT NOT NULL,
    "scenario" TEXT,
    "content" TEXT,
    "owner_id" TEXT NOT NULL,
    "status" "continuity_plan_status" NOT NULL DEFAULT 'DRAFT',
    "version_number" INTEGER NOT NULL DEFAULT 1,
    "last_tested_at" TIMESTAMP(3),
    "next_test_due" TIMESTAMP(3),
    "review_date" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "continuity_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "continuity_contacts" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "priority" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "continuity_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preparedness_checks" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "check_type" "preparedness_check_type" NOT NULL,
    "title" TEXT NOT NULL,
    "frequency_days" INTEGER NOT NULL,
    "next_due_at" TIMESTAMP(3) NOT NULL,
    "last_completed_at" TIMESTAMP(3),
    "assignee_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "preparedness_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preparedness_records" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "check_id" TEXT NOT NULL,
    "performed_at" TIMESTAMP(3) NOT NULL,
    "performed_by_id" TEXT NOT NULL,
    "outcome" "check_outcome" NOT NULL,
    "notes" TEXT,
    "issues" TEXT,
    "participants" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "preparedness_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicles" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "registration" TEXT NOT NULL,
    "make" TEXT,
    "model_name" TEXT,
    "vehicle_type" TEXT NOT NULL DEFAULT 'Minibus',
    "seats" INTEGER NOT NULL DEFAULT 4,
    "wheelchair_spaces" INTEGER NOT NULL DEFAULT 0,
    "status" "vehicle_status" NOT NULL DEFAULT 'IN_SERVICE',
    "mot_due" TIMESTAMP(3),
    "tax_due" TIMESTAMP(3),
    "insurance_expiry" TIMESTAMP(3),
    "service_due" TIMESTAMP(3),
    "mileage" INTEGER,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_inspections" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "inspected_at" TIMESTAMP(3) NOT NULL,
    "inspector_id" TEXT NOT NULL,
    "results" JSONB NOT NULL DEFAULT '[]',
    "passed" BOOLEAN NOT NULL,
    "defects" TEXT,
    "mileage" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_inspections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_bookings" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "vehicle_id" TEXT,
    "driver_id" TEXT,
    "requested_by_id" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "depart_at" TIMESTAMP(3) NOT NULL,
    "return_at" TIMESTAMP(3),
    "passenger_count" INTEGER NOT NULL DEFAULT 1,
    "wheelchair_count" INTEGER NOT NULL DEFAULT 0,
    "resident_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "transport_booking_status" NOT NULL DEFAULT 'REQUESTED',
    "mileage_start" INTEGER,
    "mileage_end" INTEGER,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "transport_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "insights" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "kind" "insight_kind" NOT NULL,
    "source_key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "severity" "risk_level" NOT NULL DEFAULT 'MEDIUM',
    "score" DOUBLE PRECISION,
    "evidence" JSONB NOT NULL DEFAULT '[]',
    "recommendation" TEXT,
    "status" "insight_status" NOT NULL DEFAULT 'NEW',
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acted_by_id" TEXT,
    "acted_at" TIMESTAMP(3),
    "action_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "insights_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "benchmark_snapshots" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT NOT NULL,
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "metrics" JSONB NOT NULL,
    "rank" INTEGER,
    "peer_count" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "benchmark_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_classifications" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "evidence_id" TEXT NOT NULL,
    "suggested_category" TEXT,
    "suggested_requirement_id" TEXT,
    "suggested_title" TEXT,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "classification_status" NOT NULL DEFAULT 'SUGGESTED',
    "provider" TEXT NOT NULL,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "evidence_classifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regulatory_updates" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "source_url" TEXT,
    "summary" TEXT NOT NULL,
    "body" TEXT,
    "published_at" TIMESTAMP(3),
    "effective_date" TIMESTAMP(3),
    "status" "regulatory_update_status" NOT NULL DEFAULT 'NEW',
    "impact_summary" TEXT,
    "affected_requirement_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "regulatory_updates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "improvement_plans" (
    "id" TEXT NOT NULL,
    "organisation_id" TEXT NOT NULL,
    "care_home_id" TEXT,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "scope" TEXT,
    "status" "improvement_plan_status" NOT NULL DEFAULT 'DRAFT',
    "is_generated" BOOLEAN NOT NULL DEFAULT false,
    "content" JSONB NOT NULL DEFAULT '{}',
    "source_insight_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "owner_id" TEXT,
    "target_date" TIMESTAMP(3),
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" JSONB,
    "updated_by" JSONB,
    "deleted_by" JSONB,

    CONSTRAINT "improvement_plans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rooms_organisation_id_care_home_id_status_idx" ON "rooms"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "rooms_care_home_id_name_key" ON "rooms"("care_home_id", "name");

-- CreateIndex
CREATE INDEX "residents_organisation_id_care_home_id_status_idx" ON "residents"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "residents_organisation_id_reference_key" ON "residents"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "resident_contacts_resident_id_idx" ON "resident_contacts"("resident_id");

-- CreateIndex
CREATE INDEX "resident_room_allocations_resident_id_idx" ON "resident_room_allocations"("resident_id");

-- CreateIndex
CREATE INDEX "resident_room_allocations_room_id_idx" ON "resident_room_allocations"("room_id");

-- CreateIndex
CREATE INDEX "resident_record_entries_resident_id_occurred_at_idx" ON "resident_record_entries"("resident_id", "occurred_at");

-- CreateIndex
CREATE INDEX "resident_access_entries_resident_id_created_at_idx" ON "resident_access_entries"("resident_id", "created_at");

-- CreateIndex
CREATE INDEX "care_plans_organisation_id_care_home_id_status_idx" ON "care_plans"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "care_plans_resident_id_idx" ON "care_plans"("resident_id");

-- CreateIndex
CREATE INDEX "care_plans_review_date_idx" ON "care_plans"("review_date");

-- CreateIndex
CREATE UNIQUE INDEX "care_plans_organisation_id_reference_key" ON "care_plans"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "care_reviews_care_plan_id_reviewed_at_idx" ON "care_reviews"("care_plan_id", "reviewed_at");

-- CreateIndex
CREATE INDEX "resident_assessments_organisation_id_care_home_id_type_idx" ON "resident_assessments"("organisation_id", "care_home_id", "type");

-- CreateIndex
CREATE INDEX "resident_assessments_resident_id_assessed_at_idx" ON "resident_assessments"("resident_id", "assessed_at");

-- CreateIndex
CREATE INDEX "resident_assessments_next_due_at_idx" ON "resident_assessments"("next_due_at");

-- CreateIndex
CREATE INDEX "care_observations_resident_id_type_recorded_at_idx" ON "care_observations"("resident_id", "type", "recorded_at");

-- CreateIndex
CREATE INDEX "care_observations_organisation_id_care_home_id_is_flagged_idx" ON "care_observations"("organisation_id", "care_home_id", "is_flagged");

-- CreateIndex
CREATE INDEX "assets_organisation_id_care_home_id_category_status_idx" ON "assets"("organisation_id", "care_home_id", "category", "status");

-- CreateIndex
CREATE INDEX "assets_next_service_due_idx" ON "assets"("next_service_due");

-- CreateIndex
CREATE UNIQUE INDEX "assets_organisation_id_reference_key" ON "assets"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "maintenance_schedules_organisation_id_care_home_id_is_activ_idx" ON "maintenance_schedules"("organisation_id", "care_home_id", "is_active");

-- CreateIndex
CREATE INDEX "maintenance_schedules_next_due_at_idx" ON "maintenance_schedules"("next_due_at");

-- CreateIndex
CREATE INDEX "work_orders_organisation_id_care_home_id_status_idx" ON "work_orders"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "work_orders_assignee_id_status_idx" ON "work_orders"("assignee_id", "status");

-- CreateIndex
CREATE INDEX "work_orders_due_date_idx" ON "work_orders"("due_date");

-- CreateIndex
CREATE UNIQUE INDEX "work_orders_organisation_id_reference_key" ON "work_orders"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "cleaning_schedules_organisation_id_care_home_id_is_active_idx" ON "cleaning_schedules"("organisation_id", "care_home_id", "is_active");

-- CreateIndex
CREATE INDEX "cleaning_schedules_next_due_at_idx" ON "cleaning_schedules"("next_due_at");

-- CreateIndex
CREATE INDEX "cleaning_checks_organisation_id_care_home_id_scheduled_for_idx" ON "cleaning_checks"("organisation_id", "care_home_id", "scheduled_for");

-- CreateIndex
CREATE INDEX "cleaning_checks_schedule_id_idx" ON "cleaning_checks"("schedule_id");

-- CreateIndex
CREATE INDEX "ipc_outbreaks_organisation_id_care_home_id_status_idx" ON "ipc_outbreaks"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ipc_outbreaks_organisation_id_reference_key" ON "ipc_outbreaks"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "ipc_audits_organisation_id_care_home_id_audited_at_idx" ON "ipc_audits"("organisation_id", "care_home_id", "audited_at");

-- CreateIndex
CREATE UNIQUE INDEX "resident_dietary_profiles_resident_id_key" ON "resident_dietary_profiles"("resident_id");

-- CreateIndex
CREATE INDEX "menus_organisation_id_care_home_id_status_idx" ON "menus"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "menu_items_menu_id_week_number_day_of_week_idx" ON "menu_items"("menu_id", "week_number", "day_of_week");

-- CreateIndex
CREATE INDEX "kitchen_checks_organisation_id_care_home_id_check_type_reco_idx" ON "kitchen_checks"("organisation_id", "care_home_id", "check_type", "recorded_at");

-- CreateIndex
CREATE INDEX "suppliers_organisation_id_status_idx" ON "suppliers"("organisation_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_organisation_id_name_key" ON "suppliers"("organisation_id", "name");

-- CreateIndex
CREATE INDEX "purchase_requests_organisation_id_care_home_id_status_idx" ON "purchase_requests"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_requests_organisation_id_reference_key" ON "purchase_requests"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "purchase_request_lines_request_id_idx" ON "purchase_request_lines"("request_id");

-- CreateIndex
CREATE INDEX "purchase_orders_organisation_id_care_home_id_status_idx" ON "purchase_orders"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "purchase_orders_supplier_id_idx" ON "purchase_orders"("supplier_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_organisation_id_reference_key" ON "purchase_orders"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "purchase_order_lines_order_id_idx" ON "purchase_order_lines"("order_id");

-- CreateIndex
CREATE INDEX "goods_receipts_order_id_idx" ON "goods_receipts"("order_id");

-- CreateIndex
CREATE INDEX "budget_lines_organisation_id_financial_year_idx" ON "budget_lines"("organisation_id", "financial_year");

-- CreateIndex
CREATE UNIQUE INDEX "budget_lines_organisation_id_care_home_id_financial_year_mo_key" ON "budget_lines"("organisation_id", "care_home_id", "financial_year", "month", "category");

-- CreateIndex
CREATE INDEX "business_contracts_organisation_id_status_idx" ON "business_contracts"("organisation_id", "status");

-- CreateIndex
CREATE INDEX "business_contracts_end_date_idx" ON "business_contracts"("end_date");

-- CreateIndex
CREATE UNIQUE INDEX "business_contracts_organisation_id_reference_key" ON "business_contracts"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "it_licences_organisation_id_status_idx" ON "it_licences"("organisation_id", "status");

-- CreateIndex
CREATE INDEX "it_licences_renewal_date_idx" ON "it_licences"("renewal_date");

-- CreateIndex
CREATE INDEX "continuity_plans_organisation_id_status_idx" ON "continuity_plans"("organisation_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "continuity_plans_organisation_id_reference_key" ON "continuity_plans"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "continuity_contacts_plan_id_idx" ON "continuity_contacts"("plan_id");

-- CreateIndex
CREATE INDEX "preparedness_checks_organisation_id_care_home_id_is_active_idx" ON "preparedness_checks"("organisation_id", "care_home_id", "is_active");

-- CreateIndex
CREATE INDEX "preparedness_checks_next_due_at_idx" ON "preparedness_checks"("next_due_at");

-- CreateIndex
CREATE INDEX "preparedness_records_check_id_performed_at_idx" ON "preparedness_records"("check_id", "performed_at");

-- CreateIndex
CREATE INDEX "vehicles_organisation_id_care_home_id_status_idx" ON "vehicles"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_organisation_id_reference_key" ON "vehicles"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "vehicle_inspections_vehicle_id_inspected_at_idx" ON "vehicle_inspections"("vehicle_id", "inspected_at");

-- CreateIndex
CREATE INDEX "transport_bookings_organisation_id_care_home_id_status_idx" ON "transport_bookings"("organisation_id", "care_home_id", "status");

-- CreateIndex
CREATE INDEX "transport_bookings_vehicle_id_depart_at_idx" ON "transport_bookings"("vehicle_id", "depart_at");

-- CreateIndex
CREATE UNIQUE INDEX "transport_bookings_organisation_id_reference_key" ON "transport_bookings"("organisation_id", "reference");

-- CreateIndex
CREATE INDEX "insights_organisation_id_kind_status_idx" ON "insights"("organisation_id", "kind", "status");

-- CreateIndex
CREATE INDEX "insights_organisation_id_care_home_id_idx" ON "insights"("organisation_id", "care_home_id");

-- CreateIndex
CREATE UNIQUE INDEX "insights_organisation_id_source_key_key" ON "insights"("organisation_id", "source_key");

-- CreateIndex
CREATE INDEX "benchmark_snapshots_organisation_id_period_start_idx" ON "benchmark_snapshots"("organisation_id", "period_start");

-- CreateIndex
CREATE UNIQUE INDEX "benchmark_snapshots_organisation_id_care_home_id_period_sta_key" ON "benchmark_snapshots"("organisation_id", "care_home_id", "period_start");

-- CreateIndex
CREATE INDEX "evidence_classifications_organisation_id_status_idx" ON "evidence_classifications"("organisation_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_classifications_evidence_id_key" ON "evidence_classifications"("evidence_id");

-- CreateIndex
CREATE INDEX "regulatory_updates_organisation_id_status_idx" ON "regulatory_updates"("organisation_id", "status");

-- CreateIndex
CREATE INDEX "improvement_plans_organisation_id_status_idx" ON "improvement_plans"("organisation_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "improvement_plans_organisation_id_reference_key" ON "improvement_plans"("organisation_id", "reference");

-- AddForeignKey
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "residents" ADD CONSTRAINT "residents_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "residents" ADD CONSTRAINT "residents_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident_contacts" ADD CONSTRAINT "resident_contacts_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident_room_allocations" ADD CONSTRAINT "resident_room_allocations_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident_room_allocations" ADD CONSTRAINT "resident_room_allocations_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident_record_entries" ADD CONSTRAINT "resident_record_entries_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident_access_entries" ADD CONSTRAINT "resident_access_entries_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plans" ADD CONSTRAINT "care_plans_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plans" ADD CONSTRAINT "care_plans_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_reviews" ADD CONSTRAINT "care_reviews_care_plan_id_fkey" FOREIGN KEY ("care_plan_id") REFERENCES "care_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident_assessments" ADD CONSTRAINT "resident_assessments_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident_assessments" ADD CONSTRAINT "resident_assessments_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_observations" ADD CONSTRAINT "care_observations_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_observations" ADD CONSTRAINT "care_observations_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_schedules" ADD CONSTRAINT "maintenance_schedules_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "maintenance_schedules" ADD CONSTRAINT "maintenance_schedules_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_orders" ADD CONSTRAINT "work_orders_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_orders" ADD CONSTRAINT "work_orders_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_orders" ADD CONSTRAINT "work_orders_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "maintenance_schedules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cleaning_schedules" ADD CONSTRAINT "cleaning_schedules_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cleaning_checks" ADD CONSTRAINT "cleaning_checks_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cleaning_checks" ADD CONSTRAINT "cleaning_checks_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "cleaning_schedules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ipc_outbreaks" ADD CONSTRAINT "ipc_outbreaks_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ipc_audits" ADD CONSTRAINT "ipc_audits_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident_dietary_profiles" ADD CONSTRAINT "resident_dietary_profiles_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident_dietary_profiles" ADD CONSTRAINT "resident_dietary_profiles_resident_id_fkey" FOREIGN KEY ("resident_id") REFERENCES "residents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menus" ADD CONSTRAINT "menus_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "menus"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kitchen_checks" ADD CONSTRAINT "kitchen_checks_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_requests" ADD CONSTRAINT "purchase_requests_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_request_lines" ADD CONSTRAINT "purchase_request_lines_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "purchase_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "purchase_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_contracts" ADD CONSTRAINT "business_contracts_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_contracts" ADD CONSTRAINT "business_contracts_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "it_licences" ADD CONSTRAINT "it_licences_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "continuity_plans" ADD CONSTRAINT "continuity_plans_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "continuity_contacts" ADD CONSTRAINT "continuity_contacts_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "continuity_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preparedness_checks" ADD CONSTRAINT "preparedness_checks_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preparedness_records" ADD CONSTRAINT "preparedness_records_check_id_fkey" FOREIGN KEY ("check_id") REFERENCES "preparedness_checks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_inspections" ADD CONSTRAINT "vehicle_inspections_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_bookings" ADD CONSTRAINT "transport_bookings_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_bookings" ADD CONSTRAINT "transport_bookings_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "insights" ADD CONSTRAINT "insights_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "benchmark_snapshots" ADD CONSTRAINT "benchmark_snapshots_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "improvement_plans" ADD CONSTRAINT "improvement_plans_care_home_id_fkey" FOREIGN KEY ("care_home_id") REFERENCES "care_homes"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Grant the Phase 7 and 8 permissions to the built-in roles of existing organisations.
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['asset:view', 'asset:export', 'maintenance:view', 'maintenance:export', 'housekeeping:view', 'housekeeping:export', 'catering:view', 'catering:export', 'procurement:view', 'procurement:export', 'continuity:view', 'continuity:export', 'transport:view', 'transport:export', 'business:view', 'business:export', 'insight:view']::text[])) WHERE "key" = 'group_management' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['resident:view', 'resident:export', 'clinical:view', 'asset:view', 'asset:create', 'asset:edit', 'asset:archive', 'asset:export', 'maintenance:view', 'maintenance:create', 'maintenance:edit', 'maintenance:assign', 'maintenance:close', 'maintenance:verify', 'maintenance:export', 'housekeeping:view', 'housekeeping:create', 'housekeeping:edit', 'housekeeping:assign', 'housekeeping:verify', 'housekeeping:close', 'housekeeping:export', 'catering:view', 'catering:export', 'procurement:view', 'procurement:approve', 'procurement:reject', 'procurement:export', 'continuity:view', 'continuity:edit', 'continuity:export', 'transport:view', 'transport:create', 'transport:edit', 'transport:assign', 'transport:export', 'business:view', 'business:export', 'insight:view']::text[])) WHERE "key" = 'regional_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['resident:view', 'clinical:view', 'asset:view', 'asset:create', 'asset:edit', 'asset:archive', 'asset:export', 'asset:configure', 'maintenance:view', 'maintenance:create', 'maintenance:edit', 'maintenance:assign', 'maintenance:close', 'maintenance:verify', 'maintenance:export', 'maintenance:configure', 'housekeeping:view', 'housekeeping:create', 'housekeeping:edit', 'housekeeping:assign', 'housekeeping:verify', 'housekeeping:close', 'housekeeping:export', 'housekeeping:configure', 'catering:view', 'catering:create', 'catering:edit', 'catering:publish', 'catering:export', 'catering:configure', 'procurement:view', 'procurement:export', 'continuity:view', 'continuity:create', 'continuity:edit', 'continuity:approve', 'continuity:export', 'continuity:configure', 'transport:view', 'transport:create', 'transport:edit', 'transport:assign', 'transport:export', 'transport:configure', 'business:view', 'business:export', 'insight:view', 'insight:create', 'insight:edit', 'insight:configure']::text[])) WHERE "key" = 'compliance_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['clinical:view', 'asset:view', 'asset:export', 'maintenance:view', 'maintenance:verify', 'maintenance:export', 'housekeeping:view', 'housekeeping:verify', 'housekeeping:export', 'catering:view', 'catering:export', 'continuity:view', 'continuity:approve', 'continuity:export', 'transport:view', 'transport:export', 'insight:view']::text[])) WHERE "key" = 'quality_assurance_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['resident:view', 'resident:create', 'resident:edit', 'resident:assign', 'resident:close', 'resident:export', 'clinical:view', 'clinical:create', 'clinical:edit', 'clinical:approve', 'clinical:assign', 'asset:view', 'asset:create', 'asset:edit', 'maintenance:view', 'maintenance:create', 'maintenance:edit', 'maintenance:assign', 'maintenance:close', 'maintenance:verify', 'housekeeping:view', 'housekeeping:create', 'housekeeping:edit', 'housekeeping:assign', 'housekeeping:verify', 'housekeeping:close', 'catering:view', 'catering:create', 'catering:edit', 'catering:publish', 'procurement:view', 'procurement:create', 'procurement:edit', 'procurement:submit', 'continuity:view', 'continuity:create', 'continuity:edit', 'transport:view', 'transport:create', 'transport:edit', 'transport:assign', 'business:view', 'insight:view']::text[])) WHERE "key" = 'care_home_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['resident:view', 'resident:create', 'resident:edit', 'clinical:view', 'clinical:create', 'clinical:edit', 'clinical:approve', 'asset:view', 'asset:create', 'maintenance:view', 'maintenance:create', 'maintenance:edit', 'maintenance:assign', 'housekeeping:view', 'housekeeping:create', 'housekeeping:edit', 'housekeeping:verify', 'catering:view', 'catering:create', 'catering:edit', 'procurement:view', 'procurement:create', 'procurement:edit', 'procurement:submit', 'continuity:view', 'transport:view', 'transport:create', 'transport:edit']::text[])) WHERE "key" = 'deputy_home_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['asset:view', 'maintenance:view', 'maintenance:create', 'housekeeping:view', 'housekeeping:create', 'housekeeping:edit', 'catering:view', 'continuity:view', 'transport:view']::text[])) WHERE "key" = 'compliance_officer' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['maintenance:view', 'maintenance:create', 'housekeeping:view', 'housekeeping:create', 'housekeeping:edit', 'housekeeping:assign', 'catering:view', 'catering:create', 'catering:edit', 'procurement:view', 'procurement:create', 'procurement:submit', 'transport:view', 'transport:create']::text[])) WHERE "key" = 'department_manager' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['resident:view', 'clinical:view', 'clinical:create', 'maintenance:create', 'housekeeping:view', 'housekeeping:create', 'catering:view', 'transport:view', 'transport:create']::text[])) WHERE "key" = 'staff_member' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['asset:view', 'maintenance:view', 'housekeeping:view', 'catering:view', 'continuity:view', 'transport:view']::text[])) WHERE "key" = 'auditor' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['asset:view', 'maintenance:view', 'housekeeping:view', 'catering:view', 'continuity:view', 'transport:view', 'insight:view']::text[])) WHERE "key" = 'read_only_reviewer' AND "is_system" = true;
UPDATE "roles" SET "permissions" = ARRAY(SELECT DISTINCT unnest("permissions" || ARRAY['resident:view', 'resident:create', 'resident:edit', 'resident:archive', 'resident:assign', 'resident:close', 'resident:export', 'resident:configure', 'clinical:view', 'clinical:create', 'clinical:edit', 'clinical:approve', 'clinical:assign', 'clinical:export', 'clinical:configure', 'asset:view', 'asset:create', 'asset:edit', 'asset:archive', 'asset:export', 'asset:configure', 'maintenance:view', 'maintenance:create', 'maintenance:edit', 'maintenance:assign', 'maintenance:close', 'maintenance:verify', 'maintenance:export', 'maintenance:configure', 'housekeeping:view', 'housekeeping:create', 'housekeeping:edit', 'housekeeping:assign', 'housekeeping:verify', 'housekeeping:close', 'housekeeping:export', 'housekeeping:configure', 'catering:view', 'catering:create', 'catering:edit', 'catering:publish', 'catering:export', 'catering:configure', 'procurement:view', 'procurement:create', 'procurement:edit', 'procurement:submit', 'procurement:approve', 'procurement:reject', 'procurement:export', 'procurement:configure', 'continuity:view', 'continuity:create', 'continuity:edit', 'continuity:approve', 'continuity:export', 'continuity:configure', 'transport:view', 'transport:create', 'transport:edit', 'transport:assign', 'transport:export', 'transport:configure', 'business:view', 'business:create', 'business:edit', 'business:export', 'business:configure', 'insight:view', 'insight:create', 'insight:edit', 'insight:configure']::text[])) WHERE "key" = 'organisation_administrator' AND "is_system" = true;
INSERT INTO "roles" ("id", "organisation_id", "key", "name", "description", "is_system", "permissions", "updated_at")
SELECT gen_random_uuid()::text, "id", 'clinical_lead', 'Clinical Lead', 'Oversees resident care, assessments and clinical records for a home.', true, ARRAY['resident:view', 'resident:create', 'resident:edit', 'resident:assign', 'resident:close', 'resident:export', 'clinical:view', 'clinical:create', 'clinical:edit', 'clinical:approve', 'clinical:assign', 'clinical:export', 'housekeeping:view', 'housekeeping:create', 'housekeeping:edit', 'housekeeping:verify', 'catering:view', 'maintenance:view', 'maintenance:create', 'correctiveAction:view', 'correctiveAction:create', 'correctiveAction:edit', 'correctiveAction:submit', 'evidence:view', 'evidence:create', 'evidence:edit', 'task:view', 'task:create', 'task:edit', 'task:assign', 'task:close', 'dashboard:view', 'careHome:view', 'user:view', 'incident:view', 'incident:create', 'incident:edit', 'compliance:view']::text[], CURRENT_TIMESTAMP FROM "organisations"
ON CONFLICT ("organisation_id", "key") DO NOTHING;
INSERT INTO "roles" ("id", "organisation_id", "key", "name", "description", "is_system", "permissions", "updated_at")
SELECT gen_random_uuid()::text, "id", 'maintenance_officer', 'Maintenance Officer', 'Carries out and records maintenance and inspections.', true, ARRAY['asset:view', 'asset:create', 'asset:edit', 'maintenance:view', 'maintenance:create', 'maintenance:edit', 'maintenance:close', 'transport:view', 'transport:create', 'evidence:view', 'evidence:create', 'task:view', 'task:edit', 'task:close', 'dashboard:view', 'careHome:view']::text[], CURRENT_TIMESTAMP FROM "organisations"
ON CONFLICT ("organisation_id", "key") DO NOTHING;
INSERT INTO "roles" ("id", "organisation_id", "key", "name", "description", "is_system", "permissions", "updated_at")
SELECT gen_random_uuid()::text, "id", 'catering_manager', 'Catering Manager', 'Plans menus, dietary needs and kitchen checks.', true, ARRAY['catering:view', 'catering:create', 'catering:edit', 'catering:publish', 'catering:export', 'resident:view', 'procurement:view', 'procurement:create', 'procurement:submit', 'evidence:view', 'evidence:create', 'task:view', 'task:edit', 'task:close', 'dashboard:view', 'careHome:view']::text[], CURRENT_TIMESTAMP FROM "organisations"
ON CONFLICT ("organisation_id", "key") DO NOTHING;
