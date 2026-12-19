-- Two more layouts that use the same site data: a split page with a sticky video pane, and a quiet centred one.
INSERT OR IGNORE INTO templates (id, name, video, thumb, sort, active, updated_at) VALUES ('editorial', 'مقسوم (Editorial)', NULL, NULL, 1, 1, 0);
INSERT OR IGNORE INTO templates (id, name, video, thumb, sort, active, updated_at) VALUES ('atelier', 'أتيليه (Atelier)', NULL, NULL, 2, 1, 0);
