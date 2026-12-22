
const AboutSection = () => {
  return (
    <section id="about" className="px-6 py-24">
      <div className="mx-auto grid max-w-7xl gap-12 md:grid-cols-2">
        <div>
          <span className="text-sm font-bold uppercase tracking-widest text-[#8BAA55]">
            About Headaway
          </span>

          <h2 className="mt-5 text-4xl font-bold leading-tight md:text-5xl">
            Making your study journey easier.
          </h2>
        </div>

        <div>
          <p className="text-lg leading-8 text-gray-600">
            Headaway helps Tunisian students prepare for their academic
            journey in Germany. We bring essential preparation steps,
            document guidance, and useful information together in one place.
          </p>

          <p className="mt-5 leading-8 text-gray-600">
            Our goal is to make the preparation process more understandable,
            organized, and accessible for every student.
          </p>
        </div>
      </div>
    </section>
  );
};

export default AboutSection;
