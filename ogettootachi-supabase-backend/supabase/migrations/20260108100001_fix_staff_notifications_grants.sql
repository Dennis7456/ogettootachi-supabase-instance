-- Fix migration: Grant permissions for staff notifications
-- The previous migration partially applied but failed on GRANT due to function name conflict

-- Rename the staff-specific function to avoid conflict with existing notification system
DROP FUNCTION IF EXISTS get_unread_notification_count();

-- Create staff-specific function with unique name
CREATE OR REPLACE FUNCTION get_staff_unread_notification_count()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    count_result INTEGER;
BEGIN
    SELECT COUNT(*) INTO count_result
    FROM staff_notifications
    WHERE user_id = auth.uid() AND is_read = FALSE;
    
    RETURN count_result;
END;
$$;

-- Grant permissions (use specific function signatures to avoid ambiguity)
GRANT SELECT, UPDATE ON staff_notifications TO authenticated;
GRANT EXECUTE ON FUNCTION create_staff_notification(UUID, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_notification_read(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_all_notifications_read() TO authenticated;
GRANT EXECUTE ON FUNCTION get_staff_unread_notification_count() TO authenticated;
