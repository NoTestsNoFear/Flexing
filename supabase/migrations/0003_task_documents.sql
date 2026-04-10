-- Add document columns to tasks table
alter table public.tasks
  add column if not exists design_document text,
  add column if not exists implementation_plan text;

-- Migrate existing tasks: build a design_document from their current flat fields
update public.tasks as t
set design_document = concat(
  '# ', t.title, E'\n\n',
  '## Description', E'\n\n', t.description, E'\n\n',
  '## Execution Steps', E'\n\n',
  coalesce((
    select string_agg(concat('- ', es.content), E'\n' order by es.position)
    from public.task_execution_steps es
    where es.task_id = t.id
  ), '(none)'),
  E'\n\n',
  '## Success Criteria', E'\n\n',
  coalesce((
    select string_agg(concat('- ', ec.content), E'\n' order by ec.position)
    from public.task_evaluation_criteria ec
    where ec.task_id = t.id
  ), '(none)'),
  E'\n\n',
  '## Expected Output', E'\n\n', t.expected_output
)
where t.design_document is null;

-- Drop the step and criteria tables (data has been migrated into design_document)
drop table if exists public.task_execution_steps;
drop table if exists public.task_evaluation_criteria;

-- Remove the expected_output column (now in design_document)
alter table public.tasks drop column if exists expected_output;
