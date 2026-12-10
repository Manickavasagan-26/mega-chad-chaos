import { reddit } from '@devvit/web/server';

export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: 'Mega Chad Chaos: he never skipped leg day',
  });
};
