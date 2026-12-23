-- Stop enqueuing recaps when a training is completed.
drop trigger if exists enqueue_training_recap on public.trainings;
