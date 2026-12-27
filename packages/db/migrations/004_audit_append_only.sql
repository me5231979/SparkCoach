-- The audit log can be added to and read by the app, never changed or erased.
revoke update, delete, truncate on audit_log from spark_rls;
