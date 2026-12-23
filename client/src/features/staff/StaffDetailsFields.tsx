import {
  employmentTypeLabels,
  employmentTypes,
  jobRoleLabels,
  jobRoles,
  type StaffDetails,
} from "@velvet-cakes/shared";
import { useFormContext } from "react-hook-form";
import styles from "./Staff.module.scss";

// The employment type and job role inputs, shared by the "Add staff" and
// "Edit work details" forms. It reads the form from the FormProvider around it.
export function StaffDetailsFields() {
  const {
    register,
    formState: { errors },
  } = useFormContext<StaffDetails>();

  return (
    <>
      <div className={styles.field}>
        <label htmlFor="employmentType">Employment type</label>
        <select id="employmentType" {...register("employmentType")}>
          {employmentTypes.map((type) => (
            <option key={type} value={type}>
              {employmentTypeLabels[type]}
            </option>
          ))}
        </select>
      </div>

      <fieldset
        className={styles.checkboxes}
        aria-invalid={errors.jobRoles ? true : undefined}
        aria-describedby={errors.jobRoles ? "jobRoles-error" : undefined}
      >
        <legend>Trained as</legend>
        {jobRoles.map((role) => (
          <label key={role}>
            <input type="checkbox" value={role} {...register("jobRoles")} />
            {jobRoleLabels[role]}
          </label>
        ))}
        {errors.jobRoles && (
          <p id="jobRoles-error" className={styles.error}>
            {errors.jobRoles.message}
          </p>
        )}
      </fieldset>
    </>
  );
}
