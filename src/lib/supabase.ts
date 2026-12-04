import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://patmdzbmalujrssxtlhn.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBhdG1kemJtYWx1anJzc3h0bGhuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUyNjIzMTIsImV4cCI6MjEwMDgzODMxMn0.WIkNXmkbF92qRgYXd74duvKcsLEPMPgLz5IJ64JDBgc';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
