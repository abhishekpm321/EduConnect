
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  MonitorPlay,
  Users,
  ClipboardCheck,
  MessageCircle,
  Video,
  CheckCircle2,
  PlayCircle,
  Menu,
  Sparkles,
  BookMarked,
  Trophy,
} from "lucide-react";

const courses = [
  {
    title: "Web Development",
    category: "Programming",
    description: "Learn HTML, CSS, JavaScript and modern web development.",
    icon: MonitorPlay,
    color: "bg-blue-100 text-blue-700",
    topics: ["HTML & CSS", "JavaScript", "React & Next.js"],
  },
  {
    title: "Database Management",
    category: "Computer Science",
    description: "Understand databases, queries and data management.",
    icon: BookMarked,
    color: "bg-violet-100 text-violet-700",
    topics: ["Database Basics", "SQL", "MongoDB"],
  },
  {
    title: "Programming Fundamentals",
    category: "Programming",
    description: "Build a strong foundation in programming concepts.",
    icon: GraduationCap,
    color: "bg-emerald-100 text-emerald-700",
    topics: ["Variables", "Control Structures", "Functions"],
  },
];

const features = [
  {
    icon: BookOpen,
    title: "Structured Courses",
    description: "Explore organized subjects, chapters and learning topics.",
  },
  {
    icon: ClipboardCheck,
    title: "Online Examinations",
    description: "Practice your knowledge through online assessments.",
  },
  {
    icon: MessageCircle,
    title: "Student–Teacher Chat",
    description: "Connect with teachers and get help with your learning.",
  },
  {
    icon: Video,
    title: "Online Meetings",
    description: "Participate in scheduled learning sessions and meetings.",
  },
  {
    icon: MonitorPlay,
    title: "Learning Materials",
    description: "Access notes and study materials for your enrolled courses.",
  },
  {
    icon: Trophy,
    title: "Track Your Progress",
    description: "Keep track of your learning activities and exam results.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      {/* Navigation */}
      <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <GraduationCap size={25} />
            </div>
            <span className="text-2xl font-extrabold tracking-tight">
              Edu<span className="text-blue-600">Connect</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <Link href="/" className="text-blue-600">Home</Link>
            <a href="#courses" className="transition hover:text-blue-600">Courses</a>
            <a href="#features" className="transition hover:text-blue-600">Features</a>
            <a href="#about" className="transition hover:text-blue-600">About Us</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="hidden rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 sm:block"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Get Started <ArrowRight size={15} className="ml-1 inline" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-slate-950">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 md:grid-cols-2 md:py-28 lg:px-8">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-400/10 px-4 py-2 text-sm font-medium text-blue-200">
              <Sparkles size={16} />
              Your learning journey starts here
            </div>

            <h1 className="max-w-xl text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
              Learn Today.
              <span className="block text-blue-400">Lead Tomorrow.</span>
            </h1>

            <p className="mt-6 max-w-lg text-base leading-8 text-slate-300 sm:text-lg">
              Discover new subjects, explore learning topics and develop
              valuable skills with EduConnect's online learning platform.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <a
                href="#courses"
                className="rounded-xl bg-blue-600 px-7 py-3.5 font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500"
              >
                Explore Courses <ArrowRight size={18} className="ml-2 inline" />
              </a>

              <Link
                href="/register"
                className="rounded-xl border border-slate-500 px-7 py-3.5 font-semibold text-white transition hover:bg-white/10"
              >
                Join EduConnect
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap gap-6 text-sm text-slate-300">
              <span className="flex items-center gap-2">
                <CheckCircle2 size={17} className="text-blue-400" />
                Flexible learning
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle2 size={17} className="text-blue-400" />
                Expert guidance
              </span>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-3xl border border-white/10 bg-white/10 p-3 shadow-2xl backdrop-blur">
              <div className="rounded-2xl bg-white p-6 sm:p-8">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">
                      Welcome to learning
                    </p>
                    <h2 className="mt-1 text-2xl font-bold text-slate-900">
                      Explore. Learn. Grow.
                    </h2>
                  </div>
                  <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
                    <GraduationCap size={28} />
                  </div>
                </div>

                <div className="mt-8 space-y-4">
                  {courses.map((course, index) => {
                    const Icon = course.icon;
                    return (
                      <div
                        key={course.title}
                        className="flex items-center gap-4 rounded-xl border border-slate-100 p-4"
                      >
                        <div className={`rounded-xl p-3 ${course.color}`}>
                          <Icon size={23} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-800">
                            {course.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {course.topics.length} sample topics
                          </p>
                        </div>
                        <span className="text-sm font-semibold text-blue-600">
                          0{index + 1}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-6 rounded-xl bg-blue-50 p-4">
                  <p className="font-semibold text-blue-900">
                    Your future starts with learning.
                  </p>
                  <p className="mt-1 text-sm text-blue-700">
                    Discover your next learning opportunity.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Highlights */}
      <section className="border-b border-slate-100 bg-white">
        <div className="mx-auto grid max-w-7xl gap-6 px-5 py-8 sm:grid-cols-3 lg:px-8">
          {[
            { icon: BookOpen, title: "Subject-based Learning", text: "Organized learning content" },
            { icon: Users, title: "Teacher Guidance", text: "Learn with teacher support" },
            { icon: PlayCircle, title: "Flexible Access", text: "Explore learning opportunities" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-center gap-4">
                <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                  <Icon size={24} />
                </div>
                <div>
                  <h3 className="font-bold">{item.title}</h3>
                  <p className="mt-1 text-sm text-slate-500">{item.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Courses */}
      <section id="courses" className="scroll-mt-24 bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-semibold uppercase tracking-widest text-blue-600">
              Explore learning
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Discover Our Subjects
            </h2>
            <p className="mt-4 leading-7 text-slate-500">
              Explore subject previews and discover the topics you can learn
              through EduConnect.
            </p>
          </div>

          <div className="mt-12 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => {
              const Icon = course.icon;
              return (
                <article
                  key={course.title}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
                >
                  <div className="flex h-40 items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
                    <div className={`rounded-2xl p-6 ${course.color}`}>
                      <Icon size={48} />
                    </div>
                  </div>

                  <div className="p-6">
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                      {course.category}
                    </span>

                    <h3 className="mt-4 text-xl font-bold">
                      {course.title}
                    </h3>

                    <p className="mt-3 min-h-12 text-sm leading-6 text-slate-500">
                      {course.description}
                    </p>

                    <div className="mt-5 border-t border-slate-100 pt-5">
                      <p className="text-sm font-semibold text-slate-700">
                        Topics covered
                      </p>
                      <ul className="mt-3 space-y-2">
                        {course.topics.map((topic) => (
                          <li
                            key={topic}
                            className="flex items-center gap-2 text-sm text-slate-500"
                          >
                            <CheckCircle2 size={15} className="text-blue-600" />
                            {topic}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link
                      href="/login"
                      className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition group-hover:bg-blue-600"
                    >
                      Access Course <ArrowRight size={16} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          <p className="mt-8 text-center text-sm text-slate-500">
            These are sample course previews. Your actual subjects will be
            connected to the EduConnect database in the next integration step.
          </p>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-24 bg-white py-20">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-semibold uppercase tracking-widest text-blue-600">
              Learning experience
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Everything You Need to Learn
            </h2>
            <p className="mt-4 leading-7 text-slate-500">
              EduConnect brings learning resources, assessments and
              communication together in one platform.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-slate-200 p-7 transition hover:border-blue-200 hover:shadow-lg"
                >
                  <div className="inline-flex rounded-xl bg-blue-50 p-3 text-blue-600">
                    <Icon size={25} />
                  </div>
                  <h3 className="mt-5 text-lg font-bold">{feature.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-500">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About */}
      <section id="about" className="scroll-mt-24 bg-slate-50 py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 md:grid-cols-2 lg:px-8">
          <div>
            <p className="font-semibold uppercase tracking-widest text-blue-600">
              About EduConnect
            </p>
            <h2 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl">
              A Better Way to Experience Online Learning
            </h2>
            <p className="mt-5 leading-8 text-slate-600">
              EduConnect is a learning management platform designed to bring
              students, teachers and learning resources together. Explore
              subjects, connect with teachers and continue your learning
              journey in one place.
            </p>
            <Link
              href="/register"
              className="mt-7 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 font-semibold text-white transition hover:bg-blue-700"
            >
              Get Started <ArrowRight size={17} />
            </Link>
          </div>

          <div className="rounded-3xl bg-slate-950 p-8 text-white sm:p-10">
            <div className="inline-flex rounded-xl bg-blue-500/20 p-3 text-blue-300">
              <GraduationCap size={32} />
            </div>
            <h3 className="mt-6 text-2xl font-bold">
              Your learning journey, connected.
            </h3>
            <p className="mt-4 leading-7 text-slate-300">
              Discover subjects, learn from teachers, access resources and
              develop your knowledge through a connected learning experience.
            </p>
            <div className="mt-8 space-y-4">
              {[
                "Explore available subjects",
                "Learn with teacher guidance",
                "Access course materials",
                "Take online assessments",
              ].map((item) => (
                <div key={item} className="flex items-center gap-3 text-sm">
                  <CheckCircle2 size={18} className="text-blue-400" />
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-blue-600 px-5 py-16 text-center text-white">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-3xl font-extrabold sm:text-4xl">
            Ready to Start Learning?
          </h2>
          <p className="mt-4 leading-7 text-blue-100">
            Create your student account and begin your EduConnect journey.
          </p>
          <Link
            href="/register"
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 font-bold text-blue-700 transition hover:bg-blue-50"
          >
            Create Student Account <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950 px-5 py-10 text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-white">
            <GraduationCap size={25} className="text-blue-400" />
            <span className="text-xl font-bold">
              Edu<span className="text-blue-400">Connect</span>
            </span>
          </div>

          <p className="text-sm">
            © {new Date().getFullYear()} EduConnect. All rights reserved.
          </p>

          <div className="flex gap-5 text-sm">
            <Link href="/login" className="transition hover:text-white">
              Login
            </Link>
            <Link href="/register" className="transition hover:text-white">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

