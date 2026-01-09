-- Migration: Add staff notifications table for in-app notifications
-- Staff users receive notifications on their dashboard only (no email notifications)

-- Create staff_notifications table
CREATE TABLE IF NOT EXISTS staff_notifications (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('message', 'appointment', 'insight', 'news', 'practice_area', 'career', 'system')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    is_read BOOLEAN DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_staff_notifications_user_id ON staff_notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_staff_notifications_is_read ON staff_notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_staff_notifications_type ON staff_notifications(type);
CREATE INDEX IF NOT EXISTS idx_staff_notifications_created_at ON staff_notifications(created_at DESC);

-- Enable RLS
ALTER TABLE staff_notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies for staff_notifications
-- Users can only view their own notifications
CREATE POLICY "Users can view their own notifications"
    ON staff_notifications
    FOR SELECT
    USING (auth.uid() = user_id);

-- Users can update their own notifications (mark as read)
CREATE POLICY "Users can update their own notifications"
    ON staff_notifications
    FOR UPDATE
    USING (auth.uid() = user_id);

-- Service role can insert notifications
CREATE POLICY "Service role can insert notifications"
    ON staff_notifications
    FOR INSERT
    WITH CHECK (true);

-- Service role can delete notifications
CREATE POLICY "Service role can delete notifications"
    ON staff_notifications
    FOR DELETE
    USING (true);

-- Function to create a staff notification
CREATE OR REPLACE FUNCTION create_staff_notification(
    p_user_id UUID,
    p_type TEXT,
    p_title TEXT,
    p_message TEXT,
    p_metadata JSONB DEFAULT '{}'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    notification_id UUID;
BEGIN
    INSERT INTO staff_notifications (user_id, type, title, message, metadata)
    VALUES (p_user_id, p_type, p_title, p_message, p_metadata)
    RETURNING id INTO notification_id;
    
    RETURN notification_id;
END;
$$;

-- Function to mark notification as read
CREATE OR REPLACE FUNCTION mark_notification_read(p_notification_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE staff_notifications
    SET is_read = TRUE, read_at = NOW(), updated_at = NOW()
    WHERE id = p_notification_id AND user_id = auth.uid();
    
    RETURN FOUND;
END;
$$;

-- Function to mark all notifications as read for a user
CREATE OR REPLACE FUNCTION mark_all_notifications_read()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    updated_count INTEGER;
BEGIN
    UPDATE staff_notifications
    SET is_read = TRUE, read_at = NOW(), updated_at = NOW()
    WHERE user_id = auth.uid() AND is_read = FALSE;
    
    GET DIAGNOSTICS updated_count = ROW_COUNT;
    RETURN updated_count;
END;
$$;

-- Function to get unread notification count for a user
CREATE OR REPLACE FUNCTION get_unread_notification_count()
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

-- Trigger function to notify staff when a new message is submitted
CREATE OR REPLACE FUNCTION notify_staff_on_new_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    staff_user RECORD;
BEGIN
    -- Notify all staff and admin users about new messages
    FOR staff_user IN 
        SELECT id FROM profiles WHERE role IN ('staff', 'admin') AND is_active = TRUE
    LOOP
        PERFORM create_staff_notification(
            staff_user.id,
            'message',
            'New Message Received',
            'A new message has been submitted from ' || COALESCE(NEW.name, 'Anonymous'),
            jsonb_build_object('message_id', NEW.id, 'sender_name', NEW.name, 'sender_email', NEW.email)
        );
    END LOOP;
    
    RETURN NEW;
END;
$$;

-- Trigger function to notify staff when a new appointment is submitted
CREATE OR REPLACE FUNCTION notify_staff_on_new_appointment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    staff_user RECORD;
BEGIN
    -- Notify all staff and admin users about new appointments
    FOR staff_user IN 
        SELECT id FROM profiles WHERE role IN ('staff', 'admin') AND is_active = TRUE
    LOOP
        PERFORM create_staff_notification(
            staff_user.id,
            'appointment',
            'New Appointment Request',
            'A new appointment has been requested by ' || COALESCE(NEW.client_name, 'Unknown'),
            jsonb_build_object('appointment_id', NEW.id, 'client_name', NEW.client_name, 'preferred_date', NEW.preferred_date)
        );
    END LOOP;
    
    RETURN NEW;
END;
$$;

-- Create triggers for automatic notifications (only if tables exist)
DO $$
BEGIN
    -- Check if contact_messages table exists and create trigger
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'contact_messages') THEN
        DROP TRIGGER IF EXISTS trigger_notify_staff_new_message ON contact_messages;
        CREATE TRIGGER trigger_notify_staff_new_message
            AFTER INSERT ON contact_messages
            FOR EACH ROW
            EXECUTE FUNCTION notify_staff_on_new_message();
    END IF;
    
    -- Check if appointments table exists and create trigger
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'appointments') THEN
        DROP TRIGGER IF EXISTS trigger_notify_staff_new_appointment ON appointments;
        CREATE TRIGGER trigger_notify_staff_new_appointment
            AFTER INSERT ON appointments
            FOR EACH ROW
            EXECUTE FUNCTION notify_staff_on_new_appointment();
    END IF;
END;
$$;

-- Grant necessary permissions
-- Note: Using specific function signatures to avoid ambiguity with existing functions
GRANT SELECT, UPDATE ON staff_notifications TO authenticated;
GRANT EXECUTE ON FUNCTION create_staff_notification(UUID, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_notification_read(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_all_notifications_read() TO authenticated;
-- get_unread_notification_count grant handled in fix migration due to name conflict
