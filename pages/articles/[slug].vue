<template>
  <main class="min-h-full">
    <div
      class="prose dark:prose-invert prose-blockquote:not-italic prose-pre:bg-gray-900 prose-img:ring-1 prose-img:ring-gray-200 dark:prose-img:ring-white/10 prose-img:rounded-lg"
    >
      <ContentDoc :path="`/${locale}/articles/${slug}`" tag="article">
        <template #default="{ doc }">
          <article>
            <h1 class="text-2xl font-semibold text-white">{{ doc.title }}</h1>
            <ContentRenderer :value="doc" />
          </article>
        </template>

        <template #not-found>
          <div class="not-prose text-center py-12">
            <p class="text-gray-600 dark:text-gray-400 mb-4">
              {{ $t("common.contentNotTranslated") }}
            </p>
            <div class="flex gap-4 justify-center">
              <NuxtLink
                v-if="locale !== 'en'"
                :to="`/articles/${slug}`"
                class="text-teal-500 hover:text-teal-600 dark:text-teal-400 dark:hover:text-teal-300"
              >
                {{ $t("common.viewInEnglish") }} &rarr;
              </NuxtLink>
              <NuxtLink
                v-if="locale === 'en'"
                :to="`/th/articles/${slug}`"
                class="text-teal-500 hover:text-teal-600 dark:text-teal-400 dark:hover:text-teal-300"
              >
                {{ $t("common.viewInThai") }} &rarr;
              </NuxtLink>
            </div>
          </div>
        </template>
      </ContentDoc>
    </div>
  </main>
</template>

<script setup>
const route = useRoute();
const { locale, t } = useI18n();
const slug = computed(() => {
  const value = route.params.slug;
  return Array.isArray(value) ? value[0] : value;
});

const { data: article } = await useAsyncData(
  () => `article-og-${locale.value}-${slug.value}`,
  () =>
    queryContent(`/${locale.value}/articles/${slug.value}`)
      .findOne()
      .catch(() => null),
  { watch: [locale, slug] }
);

const requestURL = useRequestURL();
const image = () =>
  new URL(`/og/${locale.value}/${slug.value}.png`, requestURL.origin).href;

useSeoMeta({
  title: () => article.value?.title ?? t("articles.title"),
  description: () => article.value?.description,
  ogTitle: () => article.value?.title ?? t("articles.title"),
  ogDescription: () => article.value?.description,
  ogImage: image,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  twitterCard: "summary_large_image",
  twitterImage: image,
  articleAuthor: "Yuttakhan",
});
</script>

<style>
.prose h2 a,
.prose h3 a {
  @apply no-underline;
}
</style>
